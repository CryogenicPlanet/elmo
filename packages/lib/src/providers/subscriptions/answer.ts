import { nonEmptyStrings } from "../registry/scrape-shared";
import type { ScrapeResult } from "../types";

export interface WebResult {
	url: string;
	title?: string;
}

/** What every subscription CLI's run is stored as, whatever its own output looks like. */
export interface SubscriptionAnswer {
	answer: string;
	/** Everything the searches returned. The answer's own links are what it cited. */
	retrieved: WebResult[];
}

export function webResults(value: unknown): WebResult[] {
	if (!Array.isArray(value)) return [];
	return value.flatMap((result) =>
		typeof result?.url === "string"
			? [{ url: result.url, ...(typeof result.title === "string" ? { title: result.title } : {}) }]
			: [],
	);
}

export function subscriptionResult(run: {
	answer: unknown;
	retrieved: WebResult[];
	queries: unknown[];
	model: string;
}): ScrapeResult {
	if (typeof run.answer !== "string" || !run.answer.trim()) throw new Error("the CLI returned no answer");
	const rawOutput: SubscriptionAnswer = { answer: run.answer, retrieved: run.retrieved };
	return { rawOutput, webQueries: [...new Set(nonEmptyStrings(run.queries))], modelVersion: run.model };
}
