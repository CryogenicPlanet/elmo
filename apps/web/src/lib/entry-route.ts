import type { DeploymentMode } from "@workspace/config/types";

export type EntryRoute = "/auth/login" | "/auth/register";

export function entryRouteForVisitor(config: { mode: DeploymentMode } | undefined): EntryRoute | null {
	if (!config || config.mode === "whitelabel") return null;
	return config.mode === "cloud" ? "/auth/register" : "/auth/login";
}
