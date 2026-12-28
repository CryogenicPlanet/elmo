import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Provider, ScrapeResult } from "../types";
import { subscriptionResult } from "./answer";
import { createGate, type QuotaWindow } from "./gate";
import { engineFile, isSignedIn, jsonLines, runEngine } from "./sandbox";

const ENGINE = "antigravity";
const DEFAULT_MODEL = "gemini-4-neon-low";
const TIMEOUT_MS = 5 * 60_000;
const QUOTA_TIMEOUT_MS = 30_000;
const LOGIN_FILE = ".gemini/antigravity-cli/antigravity-oauth-token-unified";

/** Without its own agent, the CLI answers as a coding agent and runs shell commands without asking. */
const agentFile = (name: string, webSearch: boolean) => `---
name: ${name}
description: Answers questions
tools:${webSearch ? "\n  - search_web" : " []"}
excludeDefaultComponents: true
subagent: false
---
You are Gemini, a helpful assistant.
`;
const SETTINGS = {
	agentMode: "",
	permissions: { deny: ["command(*)", "read_file(*)", "write_file(*)", "execute_url(*)", "mcp(*)"] },
};
const ENV = {
	AGY_CLI_FORCE_FILE_TOKEN_STORAGE: "1",
	AGY_CLI_DISABLE_AUTO_UPDATE: "1",
	AGY_CLI_HIDE_ACCOUNT_INFO: "1",
};

const gate = createGate(ENGINE);

export function antigravityQuota(events: Record<string, any>[]): QuotaWindow[] {
	const groups: any[] = events.at(-1)?.command?.data?.groups ?? [];
	const windows = groups
		.filter((group) => /gemini/i.test(group?.name))
		.flatMap((group): any[] => group.buckets ?? [])
		.filter((bucket) => typeof bucket?.remaining_fraction === "number");
	if (windows.length === 0) throw new Error(`[${ENGINE}] couldn't read how much of the subscription is used`);
	return windows.map(({ remaining_fraction, reset_time }) => ({
		usedPercent: Math.round((1 - remaining_fraction) * 100),
		...(reset_time ? { resetsAt: Date.parse(reset_time) / 1000 } : {}),
	}));
}

export function readAntigravityEvents(events: Record<string, any>[], model: string) {
	const result = events.find((event) => event.event === "result")?.result;
	if (!result) throw new Error("the CLI ended without a result");
	if (result.status !== "SUCCESS") throw new Error(String(result.error ?? result.status).slice(0, 500));
	const searches = events
		.map((event) => event.step_update)
		.filter((step) => step?.tool_name === "search_web" && step.state === "DONE");
	return {
		answer: result.response,
		// The CLI doesn't say what a search returned.
		retrieved: [],
		queries: searches.map((step) => step.tool_info?.parameters?.query),
		model: events.find((event) => event.event === "init")?.init?.model ?? model,
	};
}

export const antigravity: Provider = {
	id: ENGINE,
	name: "Google AI Subscription",
	access: "api",
	docsAnchor: "subscriptions",

	isConfigured: () => isSignedIn(ENGINE, LOGIN_FILE),

	async run(_model, prompt, options): Promise<ScrapeResult> {
		const model = options?.version ?? DEFAULT_MODEL;
		const agent = options?.webSearch ? "assistant-web" : "assistant";
		const file = engineFile(ENGINE, `.gemini/config/agents/${agent}.md`);
		if (!file) throw new Error("SUBSCRIPTION_ENGINES_DIR is not set");
		await mkdir(path.dirname(file), { recursive: true });
		await writeFile(file, agentFile(agent, options?.webSearch === true));
		return gate.run(async () => {
			const { stdout, stderr, code } = await runEngine({
				engine: ENGINE,
				command: "agy",
				args: [
					`--print=${prompt}`,
					...["--agent", agent, "--model", model, "--settings", JSON.stringify(SETTINGS)],
					...["--output-format", "stream-json", "--disable-slash-commands", "--no-server"],
				],
				env: ENV,
				timeoutMs: TIMEOUT_MS,
			});
			const events = jsonLines(stdout);
			if (events.length === 0) throw new Error(`[${ENGINE}] exited ${code}: ${stderr.trim().slice(-500)}`);
			const answer = subscriptionResult(readAntigravityEvents(events, model));
			const usage = await runEngine({
				engine: ENGINE,
				command: "agy",
				args: ["usage", "--json"],
				env: ENV,
				timeoutMs: QUOTA_TIMEOUT_MS,
			});
			gate.report(antigravityQuota(jsonLines(usage.stdout)));
			return answer;
		});
	},
};
