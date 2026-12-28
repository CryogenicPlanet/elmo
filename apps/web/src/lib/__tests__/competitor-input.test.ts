import { describe, expect, it } from "vitest";
import { saveableCompetitors, untrackedCompetitors } from "@/lib/competitor-input";

const globex = { name: "Globex", domains: ["globex.example"], aliases: [] };
const domainless = { name: "Initech CLI", domains: [], aliases: ["initech/cli"] };

describe("saveableCompetitors", () => {
	it("keeps a competitor without a domain, so an untouched list saves as it was", () => {
		expect(saveableCompetitors([globex, domainless])).toEqual([globex, domainless]);
	});

	it("leaves out rows that have no name yet and trims the rest", () => {
		expect(
			saveableCompetitors([
				{ name: " ", domains: ["draft.example"], aliases: [] },
				{ name: " Hooli ", domains: [" hooli.example ", ""], aliases: ["", " Hooli Inc "] },
			]),
		).toEqual([{ name: "Hooli", domains: ["hooli.example"], aliases: ["Hooli Inc"] }]);
	});
});

describe("untrackedCompetitors", () => {
	it("keeps a competitor without a domain", () => {
		expect(untrackedCompetitors([globex, domainless], [], "acme.example")).toEqual([globex, domainless]);
	});

	it("skips one already tracked, by domain or, without one, by name", () => {
		expect(
			untrackedCompetitors([globex], [{ name: "Globex Corp", domains: ["globex.example"] }], "acme.example"),
		).toEqual([]);
		expect(untrackedCompetitors([domainless], [{ name: "initech cli", domains: [] }], "acme.example")).toEqual([]);
	});

	it("skips one whose only domain is the brand's own", () => {
		expect(
			untrackedCompetitors([{ name: "Acme", domains: ["acme.example"], aliases: [] }], [], "acme.example"),
		).toEqual([]);
	});
});
