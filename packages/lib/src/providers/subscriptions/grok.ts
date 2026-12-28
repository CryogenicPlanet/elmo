import type { Provider, ScrapeResult } from "../types";
import { subscriptionResult } from "./answer";
import { readMessagesStream } from "./claude-code";
import { createGate } from "./gate";
import { isSignedIn, jsonLines, runEngine } from "./sandbox";

const ENGINE = "grok-build";
const TIMEOUT_MS = 5 * 60_000;

const gate = createGate(ENGINE);

export const grokBuild: Provider = {
	id: ENGINE,
	name: "Grok Subscription",
	access: "api",
	docsAnchor: "subscriptions",

	isConfigured: () => isSignedIn(ENGINE, ".grok/auth.json"),

	async run(_model, prompt, options): Promise<ScrapeResult> {
		return gate.run(async () => {
			const { stdout, stderr, code } = await runEngine({
				engine: ENGINE,
				command: "grok",
				args: [
					`--single=${prompt}`,
					...["--output-format", "streaming-messages-json"],
					...["--system-prompt-override", "You are Grok, a helpful assistant."],
					...(options?.webSearch ? ["--tools", "web_search"] : ["--disable-web-search"]),
					...(options?.version ? ["--model", options.version] : []),
					...["--no-subagents", "--no-plan", "--no-auto-update"],
				],
				env: { GROK_MEMORY: "0" },
				timeoutMs: TIMEOUT_MS,
			});
			const events = jsonLines(stdout);
			if (events.length === 0) throw new Error(`[${ENGINE}] exited ${code}: ${stderr.trim().slice(0, 500)}`);
			const answer = readMessagesStream(events, options?.version ?? "grok");
			// CLI 1.0.116 offers web_search but can't call it, and answers from memory instead.
			if (options?.webSearch && answer.queries.length === 0)
				throw new Error(`[${ENGINE}] answered without searching the web`);
			return subscriptionResult(answer);
		});
	},
};
