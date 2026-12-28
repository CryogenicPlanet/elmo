import { describe, expect, it } from "vitest";
import { entryRouteForVisitor } from "@/lib/entry-route";

describe("entryRouteForVisitor", () => {
	it("opens cloud on sign-up", () => {
		expect(entryRouteForVisitor({ mode: "cloud" })).toBe("/auth/register");
	});

	it("opens demo on sign-in", () => {
		expect(entryRouteForVisitor({ mode: "demo" })).toBe("/auth/login");
	});

	it("leaves whitelabel on the home page rather than starting an SSO round trip", () => {
		expect(entryRouteForVisitor({ mode: "whitelabel" })).toBeNull();
	});

	it("leaves the home page up when the deployment config has not loaded", () => {
		expect(entryRouteForVisitor(undefined)).toBeNull();
	});
});
