import { writeFile } from "node:fs/promises";
import type { Provider, ScrapeResult } from "../types";
import { subscriptionResult, webResults } from "./answer";
import { createGate, type QuotaWindow } from "./gate";
import { engineFile, isSignedIn, jsonLines, runEngine, SANDBOX_HOME } from "./sandbox";

const ENGINE = "codex";
const DEFAULT_MODEL = "gpt-6-luna";
const TIMEOUT_MS = 5 * 60_000;
const QUOTA_TIMEOUT_MS = 20_000;
const QUOTA_MAX_AGE_MS = 10 * 60_000;
/** Replaces Codex's coding-agent instructions, which would shape the answer. */
const INSTRUCTIONS = "You are ChatGPT, a helpful assistant.";
const INSTRUCTIONS_FILE = "instructions.md";
/** These bring in what the account has connected on chatgpt.com, such as its mail and private tools, and an empty home doesn't stop them. */
const ACCOUNT_FEATURES = ["apps", "plugins", "remote_plugin"];
/** `exec` is how the model reaches web search. Anything else may have told it who is asking. */
const isPublicStep = (item: Record<string, any>) =>
	["agent_message", "reasoning", "web_search", "error"].includes(item?.type) ||
	(item?.type === "tool_call" && item.tool === "exec");

const gate = createGate(ENGINE);

export function codexQuota(events: Record<string, any>[]): QuotaWindow[] {
	const limits = events.find((event) => event.id === 2)?.result?.rateLimits;
	const windows = [limits?.primary, limits?.secondary].filter((window) => typeof window?.usedPercent === "number");
	if (windows.length === 0) throw new Error(`[${ENGINE}] couldn't read how much of the subscription is used`);
	return windows.map(({ usedPercent, resetsAt }) => ({ usedPercent, resetsAt }));
}

/** `exec` doesn't say what is used, so the app server is asked. It answers while stdin is open, hence the shell. */
async function readQuota(): Promise<QuotaWindow[]> {
	const requests = [
		{ id: 1, method: "initialize", params: { clientInfo: { name: "elmo", version: "1" } } },
		{ method: "initialized" },
		{ id: 2, method: "account/rateLimits/read" },
	];
	const script = "(cat; sleep 8) | timeout 10 codex app-server | grep -m1 '\"id\":2'";
	const { stdout } = await runEngine({
		engine: ENGINE,
		command: "bash",
		args: ["-c", script],
		stdin: `${requests.map((request) => JSON.stringify(request)).join("\n")}\n`,
		timeoutMs: QUOTA_TIMEOUT_MS,
	});
	return codexQuota(jsonLines(stdout));
}

let quotaRead: { at: number; windows: Promise<QuotaWindow[]> } | undefined;

/** Shared by calls that start together, and forgotten when it fails, so the next call asks again. */
async function refreshQuota(): Promise<void> {
	if (!quotaRead || Date.now() - quotaRead.at > QUOTA_MAX_AGE_MS) {
		const windows = readQuota();
		quotaRead = { at: Date.now(), windows };
		windows.catch(() => {
			quotaRead = undefined;
		});
	}
	gate.report(await quotaRead.windows);
}

export function readCodexEvents(events: Record<string, any>[], model: string) {
	const failed = events.find((event) => event.type === "turn.failed" || event.type === "error");
	if (failed && !events.some((event) => event.type === "turn.completed"))
		throw new Error(String(failed.error?.message ?? failed.message ?? "the turn failed").slice(0, 500));
	const items = events.filter((event) => event.type === "item.completed").map((event) => event.item);
	const unexpected = items.find((item) => !isPublicStep(item));
	if (unexpected) {
		const { type, server, tool } = unexpected;
		throw new Error(`the answer used more than web search: ${[type, server, tool].filter(Boolean).join(" ")}`);
	}
	const messages = items.filter((item) => item?.type === "agent_message" && item.phase !== "commentary");
	const searches = items.filter((item) => item?.type === "web_search");
	return {
		answer: messages.at(-1)?.text,
		retrieved: searches.flatMap((search) => webResults(search.results)),
		queries: searches
			.filter((search) => search.action?.type === "search")
			.flatMap((search) => [search.action.query, ...(search.action.queries ?? [])]),
		model,
	};
}

export const codex: Provider = {
	id: ENGINE,
	name: "ChatGPT Subscription",
	access: "api",
	docsAnchor: "subscriptions",

	isConfigured: () => isSignedIn(ENGINE, ".codex/auth.json"),

	async run(_model, prompt, options): Promise<ScrapeResult> {
		const model = options?.version ?? DEFAULT_MODEL;
		const instructions = engineFile(ENGINE, INSTRUCTIONS_FILE);
		if (!instructions) throw new Error("SUBSCRIPTION_ENGINES_DIR is not set");
		await writeFile(instructions, INSTRUCTIONS);
		await refreshQuota();
		const settings = {
			model_instructions_file: `${SANDBOX_HOME}/${INSTRUCTIONS_FILE}`,
			model_reasoning_effort: "low",
			approval_policy: "never",
			"features.memories": false,
			"features.shell_tool": false,
			"skills.bundled.enabled": false,
		};
		return gate.run(async () => {
			const { stdout, stderr, code } = await runEngine({
				engine: ENGINE,
				command: "codex",
				args: [
					"exec",
					"--json",
					"--ephemeral",
					"--ignore-user-config",
					"--ignore-rules",
					"--skip-git-repo-check",
					...ACCOUNT_FEATURES.flatMap((feature) => ["--disable", feature]),
					...["--sandbox", "read-only", "--model", model],
					...["--web-search", options?.webSearch ? "live" : "disabled"],
					...Object.entries(settings).flatMap(([key, value]) => ["-c", `${key}=${JSON.stringify(value)}`]),
					"-",
				],
				stdin: prompt,
				timeoutMs: TIMEOUT_MS,
			});
			const events = jsonLines(stdout);
			if (events.length === 0) throw new Error(`[${ENGINE}] exited ${code}: ${stderr.trim().slice(-500)}`);
			return subscriptionResult(readCodexEvents(events, model));
		});
	},
};
