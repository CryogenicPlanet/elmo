import { readFile } from "node:fs/promises";
import { z } from "zod";
import type { Provider, ScrapeResult, StructuredResearchOptions, StructuredResearchResult } from "../types";
import { subscriptionResult, webResults } from "./answer";
import { createGate, type QuotaWindow } from "./gate";
import { engineFile, isSignedIn, jsonLines, runEngine } from "./sandbox";

const ENGINE = "claude-code";
/** From `claude setup-token`. Unlike a full login it never rotates, and doesn't tell the model the account's email. */
const TOKEN_FILE = "token";
const DEFAULT_MODEL = "sonnet";
/** Searching the web, not reasoning, is what is being measured. */
const EFFORT = "low";
const ANSWER_TIMEOUT_MS = 5 * 60_000;
const RESEARCH_TIMEOUT_MS = 12 * 60_000;

const gate = createGate(ENGINE);

export function claudeQuota(events: Record<string, any>[]): QuotaWindow[] {
	return events
		.filter((event) => event.type === "rate_limit_event")
		.flatMap((event) => Object.values<any>(event.rate_limit_info?.unifiedWindows ?? {}))
		.filter((window) => typeof window?.utilization === "number")
		.map((window) => ({ usedPercent: Math.round(window.utilization * 100), resetsAt: window.resetsAt }));
}

/** Reads the Messages-shaped event stream that Claude Code and Grok's CLI both write. */
export function readMessagesStream(events: Record<string, any>[], fallbackModel: string) {
	const result = events.filter((event) => event.type === "result").at(-1);
	if (!result) throw new Error("the CLI ended without a result");
	if (result.is_error || result.subtype !== "success")
		throw new Error(String(result.result ?? result.errors?.join("; ") ?? result.subtype).slice(0, 500));
	const init = events.find((event) => event.subtype === "init");
	if (init?.mcp_servers?.length) throw new Error("the answer could use the account's connected tools");
	const blocks = events
		.filter((event) => event.type === "assistant")
		.flatMap((event): any[] => (Array.isArray(event.message?.content) ? event.message.content : []));
	const searches = blocks.filter(
		(block) => ["tool_use", "server_tool_use"].includes(block?.type) && /^web_?search$/i.test(block.name),
	);
	const toolResults = events
		.flatMap((event): any[] => event.tool_use_result?.results ?? [])
		.flatMap((found) => webResults(found?.content));
	const serverResults = blocks
		.filter((block) => block?.type === "web_search_tool_result")
		.flatMap((block) => webResults(block.content));
	return {
		result,
		answer: result.result,
		retrieved: [...toolResults, ...serverResults],
		queries: searches.map((search) => search.input?.query),
		model: init?.model ?? fallbackModel,
	};
}

async function ask(
	prompt: string,
	{
		model,
		webSearch,
		timeoutMs,
		extra = [],
	}: { model: string; webSearch: boolean; timeoutMs: number; extra?: string[] },
) {
	const tokenFile = engineFile(ENGINE, TOKEN_FILE);
	if (!tokenFile) throw new Error("SUBSCRIPTION_ENGINES_DIR is not set");
	const token = (await readFile(tokenFile, "utf8")).trim();
	const tools = webSearch ? "WebSearch" : "";
	return gate.run(async () => {
		const { stdout, stderr, code } = await runEngine({
			engine: ENGINE,
			command: "claude",
			args: [
				"--print",
				"--safe-mode",
				"--strict-mcp-config",
				"--no-session-persistence",
				"--disable-slash-commands",
				...["--tools", tools, "--allowedTools", tools],
				...["--system-prompt", "You are Claude, a helpful assistant."],
				...["--model", model, "--effort", EFFORT, "--output-format", "stream-json", "--verbose"],
				...extra,
			],
			stdin: prompt,
			env: { CLAUDE_CODE_OAUTH_TOKEN: token, DISABLE_UPDATES: "1" },
			timeoutMs,
		});
		const events = jsonLines(stdout);
		gate.report(claudeQuota(events));
		if (events.length === 0) throw new Error(`[${ENGINE}] exited ${code}: ${stderr.trim().slice(0, 500)}`);
		return readMessagesStream(events, model);
	});
}

export const claudeCode: Provider = {
	id: ENGINE,
	name: "Claude Subscription",
	access: "api",
	docsAnchor: "subscriptions",

	isConfigured: () => isSignedIn(ENGINE, TOKEN_FILE),

	async run(_model, prompt, options): Promise<ScrapeResult> {
		return subscriptionResult(
			await ask(prompt, {
				model: options?.version ?? DEFAULT_MODEL,
				webSearch: options?.webSearch === true,
				timeoutMs: ANSWER_TIMEOUT_MS,
			}),
		);
	},

	async runStructuredResearch<T>({
		prompt,
		schema,
		webSearch = true,
	}: StructuredResearchOptions<T>): Promise<StructuredResearchResult<T>> {
		const { result, model } = await ask(prompt, {
			model: DEFAULT_MODEL,
			webSearch,
			timeoutMs: RESEARCH_TIMEOUT_MS,
			extra: ["--json-schema", JSON.stringify(z.toJSONSchema(schema, { target: "draft-7" }))],
		});
		return { object: schema.parse(result.structured_output), modelVersion: model };
	},
};
