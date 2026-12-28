/** GPT-6 Luna through OpenAI's Decisions API, which answers the same choice questions as Jev. */
import {
	type JevChoiceQuestion,
	type JevRequest,
	type JevResponse,
	type JevTransport,
	RateLimited,
	TooLarge,
} from "./jev";

export const LUNA_MODEL = "gpt-6-luna";
const ENDPOINT = "https://api.openai.com/v1/decisions";
const TIMEOUT_MS = 30_000;

type DecisionAnswer =
	| {
			type: "choice";
			name: string;
			choice: string;
			probabilities: { value: string; probability: number }[];
	  }
	| { type: "refusal"; name: string };

/** The API rejects a question with fewer than two choices, and one choice leaves nothing to decide. */
function onlyChoice({ criteria }: JevChoiceQuestion): string | undefined {
	const choices = Object.keys(criteria);
	return choices.length === 1 ? choices[0] : undefined;
}

function decisionsBody({ model, state, questions }: JevRequest) {
	const { rules, ...evidence } = state;
	return {
		model,
		input: [
			{ role: "developer", content: String(rules ?? "") },
			{ role: "user", content: [{ type: "input_json", data: { state: evidence } }] },
		],
		questions: Object.entries(questions)
			.filter(([, question]) => !onlyChoice(question))
			.map(([name, { type, instructions, criteria }]) => ({
				type,
				name,
				instructions,
				choices: Object.entries(criteria).map(([value, description]) => ({ value, description })),
			})),
	};
}

/** Reads the key on every call, so a key rotated in settings takes effect without a restart. */
export function lunaTransport(apiKey: () => string | undefined, fetchImpl: typeof fetch = fetch): JevTransport {
	return async (request) => {
		const key = apiKey()?.trim();
		if (!key) throw new Error("OPENAI_API_KEY is not set; Elmo judges mentions with Luna through it");
		const response = await fetchImpl(ENDPOINT, {
			method: "POST",
			headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
			body: JSON.stringify(decisionsBody(request)),
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
		if (!response.ok) throw await failure(response);
		const body = (await response.json()) as { answers?: DecisionAnswer[]; usage?: JevResponse["usage"] };
		const byName = new Map((body.answers ?? []).map((answer) => [answer.name, answer]));
		const answers = Object.fromEntries(
			Object.entries(request.questions).map(([name, question]) => {
				const only = onlyChoice(question);
				if (only) return [name, { choice: only, probabilities: { [only]: 1 } }];
				const answer = byName.get(name);
				if (answer?.type !== "choice" || !answer.probabilities?.length)
					throw new Error(`Luna ${answer?.type === "refusal" ? "refused" : "returned no answer to"} "${name}"`);
				const probabilities = Object.fromEntries(answer.probabilities.map((p) => [p.value, p.probability]));
				return [name, { choice: answer.choice, probabilities }];
			}),
		);
		return { answers, usage: body.usage };
	};
}

async function failure(response: Response): Promise<Error> {
	const detail = (await response.text().catch(() => "")).slice(0, 300);
	// OpenAI also answers 429 for an account out of credit, which waiting doesn't fix.
	if (response.status === 429 && !detail.includes("insufficient_quota"))
		return new RateLimited(Math.min(Number(response.headers.get("retry-after")) * 1000 || 1000, 60_000), detail);
	if (response.status === 400 && detail.includes("context_length_exceeded"))
		return new TooLarge(`Luna found the request too large (HTTP 400): ${detail}`);
	if ([401, 403, 429].includes(response.status))
		return new Error(`OPENAI_API_KEY was rejected (HTTP ${response.status}); check it, or its credit: ${detail}`);
	return new Error(`Luna returned HTTP ${response.status}: ${detail}`);
}
