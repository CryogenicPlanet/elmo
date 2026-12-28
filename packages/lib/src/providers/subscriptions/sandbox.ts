/**
 * Runs a vendor's own CLI, signed in to a personal subscription, as a clean stranger: an empty home
 * holding only its login, and none of the host's files. CLI flags alone don't do this, since both
 * Claude Code and Codex read machine-wide instructions from /etc, and an answer that knows who is
 * asking measures nothing. It also contains whatever a searched page talks the model into.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

export const SANDBOX_HOME = "/home/user";
const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;

const READ_ONLY = [
	"/usr",
	"/etc/ssl",
	"/etc/ca-certificates",
	"/etc/pki",
	"/etc/nsswitch.conf",
	"/etc/resolv.conf",
	"/etc/alternatives",
];

function enginesDir(): string | undefined {
	return process.env.SUBSCRIPTION_ENGINES_DIR?.trim() || undefined;
}

/** A path inside an engine's home, or undefined when subscriptions aren't set up on this host. */
export function engineFile(engine: string, relative: string): string | undefined {
	const dir = enginesDir();
	return dir && path.join(dir, engine, relative);
}

export function isSignedIn(engine: string, loginFile: string): boolean {
	const file = engineFile(engine, loginFile);
	return file !== undefined && existsSync(file);
}

function sandboxArgs(dir: string, engine: string): string[] {
	return [
		...["--unshare-all", "--share-net", "--die-with-parent", "--new-session", "--hostname", "box"],
		...READ_ONLY.flatMap((file) => ["--ro-bind-try", file, file]),
		...["--symlink", "usr/bin", "/bin", "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib", "/lib64"],
		...["--ro-bind", path.join(dir, "bin"), "/engine-bin"],
		...["--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp"],
		...["--bind", path.join(dir, engine), SANDBOX_HOME, "--chdir", "/tmp"],
	];
}

export interface EngineCommand {
	engine: string;
	command: string;
	args: string[];
	stdin?: string;
	env?: Record<string, string>;
	timeoutMs: number;
}

export interface EngineOutput {
	stdout: string;
	stderr: string;
	code: number | null;
}

/** Resolves whatever the exit code, since the CLIs explain a failure on stdout; rejects when there is no exit to read. */
export function runEngine({ engine, command, args, stdin, env, timeoutMs }: EngineCommand): Promise<EngineOutput> {
	const dir = enginesDir();
	if (!dir) throw new Error("SUBSCRIPTION_ENGINES_DIR is not set");
	return new Promise((resolve, reject) => {
		const child = spawn("bwrap", [...sandboxArgs(dir, engine), command, ...args], {
			// Not the worker's own environment, which holds the database URL and API keys.
			env: {
				HOME: SANDBOX_HOME,
				PATH: "/engine-bin:/usr/bin",
				LANG: "C.UTF-8",
				TZ: "UTC",
				...env,
			} as unknown as NodeJS.ProcessEnv,
			stdio: ["pipe", "pipe", "pipe"],
		});
		const output = { stdout: [] as Buffer[], stderr: [] as Buffer[] };
		let bytes = 0;
		let failure: string | undefined;
		const stop = (reason: string) => {
			failure ??= reason;
			child.kill("SIGKILL");
		};
		const timer = setTimeout(() => stop(`timed out after ${timeoutMs / 1000}s`), timeoutMs);
		for (const name of ["stdout", "stderr"] as const) {
			child[name].on("data", (chunk: Buffer) => {
				bytes += chunk.length;
				if (bytes > MAX_OUTPUT_BYTES) stop("wrote too much output");
				else output[name].push(chunk);
			});
		}
		child.on("error", (error) => {
			clearTimeout(timer);
			reject(new Error(`[${engine}] couldn't start: ${error.message}`));
		});
		child.on("close", (code) => {
			clearTimeout(timer);
			if (failure) return reject(new Error(`[${engine}] ${failure}`));
			resolve({
				stdout: Buffer.concat(output.stdout).toString("utf8"),
				stderr: Buffer.concat(output.stderr).toString("utf8"),
				code,
			});
		});
		// A CLI that exits before reading its prompt closes the pipe; its exit code tells that story.
		child.stdin.on("error", () => {});
		child.stdin.end(stdin ?? "");
	});
}

export function jsonLines(stdout: string): Record<string, any>[] {
	return stdout.split("\n").flatMap((line) => {
		if (!line.startsWith("{")) return [];
		try {
			return [JSON.parse(line)];
		} catch {
			return [];
		}
	});
}
