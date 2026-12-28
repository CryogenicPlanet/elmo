/**
 * Keeps tracked runs from crowding out the person whose subscription they use: a couple of calls at a
 * time, and none once a quota window is used past the ceiling, whoever used it, until it resets.
 */
const DEFAULT_CONCURRENCY = 2;
const DEFAULT_MAX_USAGE_PERCENT = 50;
const UNKNOWN_RESET_PAUSE_MS = 60 * 60 * 1000;
const LIMIT_MESSAGE = /rate.?limit|usage.?limit|quota|too many requests|\b429\b/i;

export interface QuotaWindow {
	usedPercent: number;
	/** Epoch seconds. */
	resetsAt?: number;
}

function positiveNumber(name: string, fallback: number): number {
	const raw = process.env[name]?.trim();
	if (!raw) return fallback;
	const value = Number(raw);
	if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive number, got "${raw}"`);
	return value;
}

export interface SubscriptionGate {
	run<T>(call: () => Promise<T>): Promise<T>;
	/** Called with what the vendor last said is used. */
	report(windows: QuotaWindow[]): void;
}

export function createGate(name: string, { now = Date.now } = {}): SubscriptionGate {
	let active = 0;
	let pausedUntil = 0;
	let reason = "";
	const waiting: (() => void)[] = [];

	const pause = (until: number, why: string) => {
		if (until <= pausedUntil) return;
		pausedUntil = until;
		reason = why;
		console.warn(`[${name}] paused until ${new Date(until).toISOString()}: ${why}`);
	};
	const assertOpen = () => {
		if (now() < pausedUntil)
			throw new Error(`[${name}] paused until ${new Date(pausedUntil).toISOString()}: ${reason}`);
	};

	return {
		async run(call) {
			assertOpen();
			if (active >= positiveNumber("SUBSCRIPTION_CONCURRENCY", DEFAULT_CONCURRENCY))
				await new Promise<void>((resolve) => waiting.push(resolve));
			else active++;
			try {
				// Again: the calls ahead in the queue may have reached the ceiling.
				assertOpen();
				return await call();
			} catch (error) {
				if (error instanceof Error && now() >= pausedUntil && LIMIT_MESSAGE.test(error.message))
					pause(now() + UNKNOWN_RESET_PAUSE_MS, "the subscription reported a limit");
				throw error;
			} finally {
				// Hands its slot straight to the next in line, so `active` never dips and lets a newcomer in.
				const next = waiting.shift();
				if (next) next();
				else active--;
			}
		},
		report(windows) {
			const ceiling = positiveNumber("SUBSCRIPTION_MAX_USAGE_PERCENT", DEFAULT_MAX_USAGE_PERCENT);
			for (const { usedPercent, resetsAt } of windows) {
				if (usedPercent < ceiling) continue;
				const until = resetsAt ? resetsAt * 1000 : now() + UNKNOWN_RESET_PAUSE_MS;
				pause(until, `${usedPercent}% of a quota window is used, over the ${ceiling}% ceiling`);
			}
		},
	};
}
