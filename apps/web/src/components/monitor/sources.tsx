import { Link } from "@tanstack/react-router";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { ChevronRight } from "lucide-react";
import { SiteIcon } from "@/components/site-icon";
import { useBrandId } from "@/hooks/use-brand-id";
import { useBrandParams } from "@/hooks/use-route-params";
import { m } from "@/paraglide/messages";
import type { Answer, Source } from "@/server/monitor";
import { columnStyle, Engine, Heading, number, rowStyle, Status, tableStyle, useFilters, useMonitor } from "./data";
import { ExternalSource, SearchField } from "./explorer";
import { answersPath } from "./paths";

function pagesByFrequency(answers: Answer[], query: string) {
	const pages = new Map<string, { source: Source; answers: Set<string>; models: Set<string> }>();
	for (const answer of answers) {
		for (const source of answer.sources) {
			if (![source.title, source.url].join(" ").toLowerCase().includes(query.toLowerCase())) continue;
			const page = pages.get(source.url) ?? { source, answers: new Set<string>(), models: new Set<string>() };
			page.answers.add(answer.id);
			page.models.add(answer.model);
			pages.set(source.url, page);
		}
	}
	return [...pages.values()].sort((a, b) => b.answers.size - a.answers.size);
}

const grid = "grid-cols-[1fr_auto] @3xl:grid-cols-[1fr_26%_12%]";

export function Sources() {
	const params = useBrandParams();
	const { data, isError } = useMonitor(useBrandId(), true);
	const { q } = useFilters();
	if (!data) return <Status error={isError} />;
	const pages = pagesByFrequency(data.answers, q ?? "");
	return (
		<>
			<Heading title={m.sources()} note={m.cited_pages_note()} />
			<div className="flex mb-4">
				<SearchField label={m.search_sources()} />
			</div>
			<Table className={tableStyle}>
				<TableHeader className="block">
					<TableRow className={cn(columnStyle, grid)}>
						<TableHead>{m.cited_page()}</TableHead>
						<TableHead className="hidden @3xl:block">{m.engines()}</TableHead>
						<TableHead>{m.answers()}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody className="block">
					{pages.map(({ source, answers, models }) => (
						<TableRow key={source.url} className={cn(rowStyle, grid)}>
							<TableCell className="min-w-0">
								<span className="flex items-center gap-2 text-xs text-muted-foreground">
									<SiteIcon domain={source.domain} size="xs" />
									{source.domain}
								</span>
								<ExternalSource source={source} />
							</TableCell>
							<TableCell className="hidden @3xl:flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
								{[...models].map((model) => (
									<Engine key={model} model={model} />
								))}
							</TableCell>
							<TableCell>
								<Link
									to={answersPath}
									params={params}
									search={{ pageUrl: source.url }}
									aria-label={m.answers_citing_page({ url: source.url })}
									className="flex gap-2 items-center justify-between py-2 font-medium tabular-nums hover:underline"
								>
									{number(answers.size)}
									<ChevronRight className="size-4 text-muted-foreground" />
								</Link>
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			{!pages.length && <p className="py-6 text-sm">{m.no_results_found()}</p>}
		</>
	);
}
