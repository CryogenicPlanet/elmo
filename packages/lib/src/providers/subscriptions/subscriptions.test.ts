import { afterEach, describe, expect, it, vi } from "vitest";
import { extractRun } from "../../text-extraction";
import { subscriptionResult } from "./answer";
import { antigravityQuota, readAntigravityEvents } from "./antigravity";
import { claudeQuota, readMessagesStream } from "./claude-code";
import { codexQuota, readCodexEvents } from "./codex";
import { createGate } from "./gate";

afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

// Trimmed from what each CLI printed for the same question.
const claudeEvents = [
	{ type: "system", subtype: "init", model: "claude-sonnet-5-6", tools: ["WebSearch"] },
	{
		type: "assistant",
		message: { content: [{ type: "tool_use", name: "WebSearch", input: { query: "best Arc alternatives" } }] },
	},
	{
		type: "rate_limit_event",
		rate_limit_info: { unifiedWindows: { seven_day: { utilization: 0.19, resetsAt: 1798563600 } } },
	},
	{
		type: "user",
		tool_use_result: {
			results: [
				{ content: [{ title: "Arc alternatives", url: "https://macfolio.com/arc" }] },
				"a note from the search model",
			],
		},
	},
	{ type: "result", subtype: "success", is_error: false, result: "Try [Zen](https://zen-browser.app/)." },
];
const codexEvents = [
	{ type: "item.completed", item: { type: "agent_message", text: "I'll check.", phase: "commentary" } },
	{
		type: "item.completed",
		item: {
			type: "web_search",
			action: { type: "search", queries: ["zen browser", "dia browser"] },
			results: [{ type: "text_result", title: "Zen", url: "https://zen-browser.app/" }],
		},
	},
	{
		type: "item.completed",
		item: { type: "agent_message", text: "Zen: https://zen-browser.app/.", phase: "final_answer" },
	},
	{ type: "turn.completed" },
];

describe("reading a CLI's output", () => {
	it("stores Claude's answer and searches, and cites only what the answer links to", () => {
		const run = subscriptionResult(readMessagesStream(claudeEvents, "sonnet"));
		expect(run).toMatchObject({ webQueries: ["best Arc alternatives"], modelVersion: "claude-sonnet-5-6" });
		expect(run.rawOutput).toMatchObject({ retrieved: [{ url: "https://macfolio.com/arc" }] });
		const { textContent, citations } = extractRun(run.rawOutput, "claude-code");
		expect(textContent).toBe("Try [Zen](https://zen-browser.app/).");
		expect(citations.map((c) => [c.url, c.title])).toEqual([["https://zen-browser.app/", "Zen"]]);
	});

	it("stores ChatGPT's final answer without its commentary", () => {
		const run = subscriptionResult(readCodexEvents(codexEvents, "gpt-6-luna"));
		expect(run.webQueries).toEqual(["zen browser", "dia browser"]);
		const { textContent, citations } = extractRun(run.rawOutput, "codex");
		expect(textContent).toBe("Zen: https://zen-browser.app/.");
		expect(citations.map((c) => c.url)).toEqual(["https://zen-browser.app/"]);
	});

	it("stores Gemini's answer and searches", () => {
		const search = { tool_name: "search_web", tool_info: { parameters: { query: "arc alternatives" } } };
		const events = [
			{ event: "init", init: { model: "gemini-4-neon-low" } },
			{ event: "step_update", step_update: { ...search, state: "ACTIVE" } },
			{ event: "step_update", step_update: { ...search, state: "DONE" } },
			{ event: "result", result: { status: "SUCCESS", response: "Try Zen." } },
		];
		const run = subscriptionResult(readAntigravityEvents(events, "m"));
		expect(run).toMatchObject({ webQueries: ["arc alternatives"], modelVersion: "gemini-4-neon-low" });
		expect(extractRun(run.rawOutput, "antigravity").textContent).toBe("Try Zen.");
		expect(() => readAntigravityEvents(events.slice(0, -1), "m")).toThrow("without a result");
	});

	it("fails a run that could have read the account's own tools", () => {
		const step = (item: object) => [{ type: "item.completed", item }, ...codexEvents];
		const connected = step({ type: "mcp_tool_call", server: "codex_apps", tool: "notes.search" });
		expect(() => readCodexEvents(connected, "m")).toThrow("mcp_tool_call codex_apps notes.search");
		expect(() => readCodexEvents(step({ type: "something_new" }), "m")).toThrow("something_new");
		expect(readCodexEvents(step({ type: "tool_call", tool: "exec" }), "m").answer).toContain("Zen");
		const init = { subtype: "init", mcp_servers: [{ name: "claude.ai Gmail" }] };
		expect(() => readMessagesStream([init, ...claudeEvents], "sonnet")).toThrow("connected tools");
	});

	it("keeps parentheses that belong to a link", () => {
		const answer = "[Arc](https://en.wikipedia.org/wiki/Arc_(web_browser)) (see https://arc.net).";
		const { citations } = extractRun({ answer, retrieved: [] }, "codex");
		expect(citations.map((c) => c.url)).toEqual(["https://en.wikipedia.org/wiki/Arc_(web_browser)", "https://arc.net"]);
	});

	it("fails a run with no answer instead of storing an empty one", () => {
		expect(() => readMessagesStream(claudeEvents.slice(0, -1), "sonnet")).toThrow("without a result");
		expect(() => readMessagesStream([{ type: "result", is_error: true, result: "usage limit" }], "s")).toThrow(
			"usage limit",
		);
		expect(() => readCodexEvents([{ type: "turn.failed", error: { message: "boom" } }], "m")).toThrow("boom");
		expect(() => subscriptionResult(readCodexEvents([{ type: "turn.completed" }], "m"))).toThrow("no answer");
	});
});

describe("quota", () => {
	it("reads how much of each plan is used, and never takes an unreadable answer for an unused plan", () => {
		expect(claudeQuota(claudeEvents)).toEqual([{ usedPercent: 19, resetsAt: 1798563600 }]);
		const limits = { primary: { usedPercent: 1, resetsAt: 1799020989 }, secondary: null };
		expect(codexQuota([{ id: 2, result: { rateLimits: limits } }])).toEqual([limits.primary]);
		expect(() => codexQuota([])).toThrow("couldn't read");
		const buckets = [{ remaining_fraction: 0.9, reset_time: "2026-12-31T00:00:00Z" }];
		const groups = [
			{ name: "Gemini Models", buckets },
			{ name: "Claude and GPT models", buckets: [{ remaining_fraction: 0 }] },
		];
		expect(antigravityQuota([{ command: { data: { groups } } }])).toEqual([{ usedPercent: 10, resetsAt: 1798675200 }]);
		expect(() => antigravityQuota([{ response: "" }])).toThrow("couldn't read");
	});

	it("stops calls at the ceiling until the window resets", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		let time = 1_000_000;
		const gate = createGate("test", { now: () => time });
		const call = vi.fn(async () => "ok");
		gate.report([{ usedPercent: 49, resetsAt: 2000 }]);
		await expect(gate.run(call)).resolves.toBe("ok");
		gate.report([{ usedPercent: 50, resetsAt: 2000 }]);
		await expect(gate.run(call)).rejects.toThrow("paused");
		expect(call).toHaveBeenCalledTimes(1);
		time = 2_000_000;
		await expect(gate.run(call)).resolves.toBe("ok");
	});

	it("pauses after the vendor reports a limit, but not after another failure", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const gate = createGate("test");
		const fail = (message: string) => gate.run(() => Promise.reject(new Error(message)));
		await expect(fail("connection reset")).rejects.toThrow("connection reset");
		await expect(fail("usage limit reached")).rejects.toThrow("usage limit");
		await expect(gate.run(async () => "ok")).rejects.toThrow("paused");
	});

	it("never runs more calls at once than allowed", async () => {
		vi.stubEnv("SUBSCRIPTION_CONCURRENCY", "2");
		const gate = createGate("test");
		let active = 0;
		let peak = 0;
		const call = async () => {
			peak = Math.max(peak, ++active);
			await new Promise((resolve) => setTimeout(resolve, 2));
			active--;
		};
		await Promise.all(Array.from({ length: 9 }, () => gate.run(call)));
		expect(peak).toBe(2);
	});
});
