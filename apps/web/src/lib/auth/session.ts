/**
 * Better-auth session helpers for TanStack Start.
 *
 * Server functions that check the session on navigation and in route guards.
 */
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { currentSession } from "./current-session";

export const getSession = createServerFn({ method: "GET" }).handler(async () => {
	return currentSession(getRequestHeaders());
});
