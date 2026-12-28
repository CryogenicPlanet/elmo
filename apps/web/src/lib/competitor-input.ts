import { dedupeDomains } from "@workspace/lib/citations/domain-categories";

interface CompetitorInput {
	name: string;
	domains: string[];
	aliases: string[];
}

export function saveableCompetitors(competitors: readonly CompetitorInput[]): CompetitorInput[] {
	const trimmed = (values: string[]) => values.map((value) => value.trim()).filter(Boolean);
	return competitors
		.filter((c) => c.name.trim())
		.map((c) => ({ name: c.name.trim(), domains: trimmed(c.domains), aliases: trimmed(c.aliases) }));
}

export function untrackedCompetitors(
	source: readonly CompetitorInput[],
	existing: readonly { name: string; domains: string[] }[],
	websiteHost: string,
): CompetitorInput[] {
	const nameKey = (name: string) => name.trim().toLowerCase();
	const existingNames = new Set(existing.map((c) => nameKey(c.name)));
	const existingDomains = new Set(existing.flatMap((c) => c.domains));
	return source.flatMap((c) => {
		const given = dedupeDomains(c.domains);
		const domains = given.filter((d) => d !== websiteHost);
		if (domains.length === 0 && (c.domains.length > 0 || existingNames.has(nameKey(c.name)))) return [];
		if (domains.some((d) => existingDomains.has(d))) return [];
		existingNames.add(nameKey(c.name));
		return [{ name: c.name.trim(), domains, aliases: c.aliases }];
	});
}
