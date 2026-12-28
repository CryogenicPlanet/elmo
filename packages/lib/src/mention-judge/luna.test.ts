import { describe, expect, it, vi } from "vitest";
import { type JevRequest, RateLimited, TooLarge } from "./jev";
import { LUNA_MODEL, lunaTransport } from "./luna";

const request: JevRequest = {
	model: LUNA_MODEL,
	state: { rules: "Judge one entity.", question: "Best tool?", answer: "Elmo is great." },
	questions: { brand__verdict: { type: "choice", instructions: "How?", criteria: { positive: "+", neutral: "0" } } },
};
const answered = {
	answers: [
		{
			type: "choice",
			name: "brand__verdict",
			choice: "positive",
			probabilities: [
				{ value: "positive", probability: 0.9 },
				{ value: "neutral", probability: 0.1 },
			],
			confidence: 0.9,
		},
	],
};
const respond = (status: number, body: unknown, headers?: Record<string, string>) =>
	vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status, headers }));
const ask = (fetchImpl: typeof fetch) => lunaTransport(() => "sk", fetchImpl)(request);

describe("lunaTransport", () => {
	it("asks the Decisions API and reads its answers as the judge expects them", async () => {
		const fetchImpl = respond(200, answered);
		expect((await ask(fetchImpl)).answers).toEqual({
			brand__verdict: { choice: "positive", probabilities: { positive: 0.9, neutral: 0.1 } },
		});
		const [url, init] = fetchImpl.mock.calls[0];
		expect(url).toBe("https://api.openai.com/v1/decisions");
		const body = JSON.parse(String(init?.body));
		expect(body.input).toEqual([
			{ role: "developer", content: "Judge one entity." },
			{
				role: "user",
				content: [{ type: "input_json", data: { state: { question: "Best tool?", answer: "Elmo is great." } } }],
			},
		]);
		expect(body.questions[0].choices).toEqual([
			{ value: "positive", description: "+" },
			{ value: "neutral", description: "0" },
		]);
	});

	it("answers a question with one choice itself, since the API rejects those", async () => {
		const evidence = { type: "choice" as const, instructions: "Which?", criteria: { p1: "Elmo is great." } };
		const fetchImpl = respond(200, answered);
		const withEvidence = { ...request, questions: { ...request.questions, brand__evidence: evidence } };
		const { answers } = await lunaTransport(() => "sk", fetchImpl)(withEvidence);
		expect(answers.brand__evidence).toEqual({ choice: "p1", probabilities: { p1: 1 } });
		const sent = JSON.parse(String(fetchImpl.mock.calls[0][1]?.body));
		expect(sent.questions.map((question: { name: string }) => question.name)).toEqual(["brand__verdict"]);
	});

	it("throws on a missing or refused answer rather than judging on half of one", async () => {
		await expect(ask(respond(200, { answers: [] }))).rejects.toThrow("no answer");
		const refusal = { answers: [{ type: "refusal", name: "brand__verdict" }] };
		await expect(ask(respond(200, refusal))).rejects.toThrow("refused");
	});

	it("waits out a rate limit, but not an account that is out of credit", async () => {
		await expect(ask(respond(429, {}, { "retry-after": "3" }))).rejects.toMatchObject({ retryAfterMs: 3000 });
		const broke = await ask(respond(429, { error: { code: "insufficient_quota" } })).catch((error) => error);
		expect(broke).not.toBeInstanceOf(RateLimited);
		expect(String(broke)).toContain("credit");
	});

	it("reports a request that is too large, so the judge splits it", async () => {
		const tooLarge = { error: { code: "context_length_exceeded" } };
		await expect(ask(respond(400, tooLarge))).rejects.toBeInstanceOf(TooLarge);
	});

	it("refuses to run without a key", async () => {
		const fetchImpl = respond(200, answered);
		await expect(lunaTransport(() => undefined, fetchImpl)(request)).rejects.toThrow("OPENAI_API_KEY");
		expect(fetchImpl).not.toHaveBeenCalled();
	});
});
