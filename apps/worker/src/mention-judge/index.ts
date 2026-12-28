import { createMentionAnalyzer, lunaAnalyzer, type MentionAnalyzer } from "@workspace/lib/mention-judge";
import { getCredential } from "@workspace/lib/secrets";

export type { MentionAnalyzer, RunMentions } from "@workspace/lib/mention-judge";

let current: MentionAnalyzer | undefined;

export function configureMentionAnalyzer(
	apiKey = process.env.TYPESAFE_API_KEY,
	openRouterKey: () => string | undefined = () => getCredential("OPENROUTER_API_KEY"),
): MentionAnalyzer {
	const judge = process.env.MENTION_JUDGE?.trim();
	if (judge && judge !== "luna") throw new Error(`MENTION_JUDGE must be "luna" or unset, got "${judge}"`);
	current = judge
		? lunaAnalyzer(() => getCredential("OPENAI_API_KEY"))
		: createMentionAnalyzer(apiKey, openRouterKey);
	return current;
}

export function mentionAnalyzer(): MentionAnalyzer {
	return current ?? configureMentionAnalyzer();
}
