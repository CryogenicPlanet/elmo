import { Link } from "@tanstack/react-router";
import { brandLinkParams } from "@workspace/lib/app-urls";
import { Button } from "@workspace/ui/components/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { useState } from "react";
import { SiteIcon } from "@/components/site-icon";
import { useBrandId } from "@/hooks/use-brand-id";
import { useOrganizations } from "@/hooks/use-organizations";
import { m } from "@/paraglide/messages";
import type { Answer } from "@/server/monitor";
import {
	columnStyle,
	Engine,
	Heading,
	number,
	Rate,
	rankRivals,
	rowStyle,
	Status,
	stamp,
	subsection,
	tableStyle,
	useMonitor,
} from "./data";
import { answersPath, projectPath, questionsPath } from "./paths";

export function Home() {
	return <Summary />;
}
export function Overview() {
	return <Summary project={useBrandId()} />;
}

const columns =
	"grid-cols-[minmax(0,1fr)_7rem] @lg:grid-cols-[1fr_12.5rem] @3xl:grid-cols-[1.15fr_0.6fr_minmax(12rem,1.4fr)_1fr_0.9fr_16px]";
function Summary({ project }: { project?: string }) {
	const [all, setAll] = useState(false);
	const { data, isError } = useMonitor(project);
	const { data: orgs } = useOrganizations();
	if (!data) return <Status error={isError} />;
	const { questions, answers } = data;
	const projects = orgs.flatMap((org) =>
		org.brands
			.filter((b) => !project || b.id === project)
			.map((b) => {
				const params = brandLinkParams(org, b);
				const prompts = questions.filter((q) => q.project === b.id);
				const ids = new Set(prompts.map((q) => q.id));
				const rows = answers.filter((a) => ids.has(a.question));
				return { brand: b, params, rows, prompts, top: rankRivals(rows)[0] };
			}),
	);
	const gaps = projects
		.flatMap(({ brand, params, prompts, rows }) =>
			prompts
				.flatMap((q) => {
					const results = rows.filter((a) => a.question === q.id);
					const rivals = rankRivals(results);
					if (!rivals.length || results.some((a) => a.named)) return [];
					return [{ q, brand, params, rivals, count: results.filter((a) => a.rivals.length).length }];
				})
				.sort((a, b) => b.count - a.count)
				.map((gap, rank) => ({ ...gap, rank })),
		)
		.sort((a, b) => b.count - a.count || a.rank - b.rank);
	const current = project ? projects[0] : undefined;
	return (
		<>
			<Heading title={current ? m.overview() : m.visibility_by_project()} note={m.latest_per_engine()} />
			{current ? (
				<Breakdown rows={answers} params={current.params} />
			) : (
				<>
					<Table className={tableStyle}>
						<TableHeader className="block">
							<TableRow className={cn(columnStyle, columns)}>
								<TableHead>{m.project()}</TableHead>
								<TableHead className="hidden @3xl:block">{m.questions()}</TableHead>
								<TableHead>{m.project_mentions()}</TableHead>
								<TableHead className="hidden @3xl:block">{m.top_competitor()}</TableHead>
								<TableHead className="hidden @3xl:block">{m.latest_result()}</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody className="block">
							{projects.map(({ brand, params, rows, prompts, top }) => (
								<TableRow key={brand.id} className={cn(rowStyle, columns, "relative focus-within:bg-muted")}>
									<TableCell>
										<Link
											to={projectPath}
											params={params}
											className="flex items-center gap-3 font-medium [overflow-wrap:anywhere] after:absolute after:inset-0 after:z-10"
										>
											<SiteIcon name={brand.name} domain={brand.website} size="md" />
											{brand.name}
										</Link>
									</TableCell>
									<TableCell className="hidden @3xl:block tabular-nums">{number(prompts.length)}</TableCell>
									<TableCell>
										<Rate rows={rows} />
									</TableCell>
									<TableCell className="hidden @3xl:flex items-center gap-2">
										{top && <SiteIcon name={top[0]} size="xs" />}
										{top?.[0] ?? "–"}{" "}
										<span className="ml-2 text-muted-foreground tabular-nums">{top && number(top[1])}</span>
									</TableCell>
									<TableCell className="hidden @3xl:block font-mono text-xs text-muted-foreground">
										{rows[0] ? stamp(rows[0].at) : m.no_answer()}
									</TableCell>
									<TableCell className="hidden @3xl:block">
										<ChevronRight className="size-4 text-muted-foreground" />
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</>
			)}
			<div className="mt-10 flex items-center justify-between">
				<h2 className="text-[22px] font-display font-medium tracking-tight">
					{m.gap_title()}{" "}
					<span className="text-muted-foreground ml-1 font-mono font-normal text-xs">{number(gaps.length)}</span>
				</h2>
				{current && (
					<Link to={questionsPath} params={current.params} className="flex items-center gap-1 text-sm">
						{m.all_questions()} <ChevronRight className="size-4" />
					</Link>
				)}
			</div>
			<p className="text-[13px] text-muted-foreground mb-4 text-pretty">{m.question_gaps()}</p>
			{gaps.length === 0 && <p className="text-sm">{m.no_gaps()}</p>}
			{gaps.slice(0, all ? undefined : 6).map(({ brand, params, q, rivals }) => (
				<Link
					key={q.id}
					to={answersPath}
					params={params}
					search={{ question: q.id }}
					className={cn(
						rowStyle,
						"grid-cols-1 gap-1 @3xl:gap-5",
						current ? "@3xl:grid-cols-[1fr_28%_16px]" : "@3xl:grid-cols-[16%_1fr_27%_16px]",
					)}
				>
					{!current && (
						<span className="flex items-center gap-2 text-muted-foreground text-[13px]">
							<SiteIcon name={brand.name} domain={brand.website} size="xs" />
							{brand.name}
						</span>
					)}
					<span>{q.value}</span>
					<span className="text-muted-foreground text-[13px]">
						{rivals
							.slice(0, 2)
							.map((r) => r[0])
							.join(", ")}
						{rivals.length > 2 && ` +${number(rivals.length - 2)}`}
					</span>
					<ArrowUpRight className="size-4 hidden @3xl:block text-muted-foreground" />
				</Link>
			))}
			{!all && gaps.length > 6 && (
				<Button variant="link" className="mt-2" onClick={() => setAll(true)}>
					{m.see_all_gaps()}
				</Button>
			)}
		</>
	);
}

function Breakdown({ rows, params }: { rows: Answer[]; params: { org: string; brand: string } }) {
	const rivals = rankRivals(rows);
	return (
		<div className="grid @4xl:grid-cols-2 gap-8">
			<div>
				<h2 className={subsection}>{m.mentions_by_engine()}</h2>
				{[...new Set(rows.map((a) => a.model))].sort().map((model) => (
					<Link
						key={model}
						to={answersPath}
						params={params}
						search={{ model }}
						className="flex items-center justify-between gap-2 text-sm border-b py-3 hover:bg-muted/50"
					>
						<Engine model={model} />
						<Rate rows={rows.filter((a) => a.model === model)} />
					</Link>
				))}
				{!rows.length && m.no_answers_yet()}
			</div>
			<div>
				<h2 className={subsection}>{m.competing_mentions()}</h2>
				{rivals.slice(0, 5).map(([name, count]) => (
					<Link
						to={answersPath}
						params={params}
						search={{ rival: name }}
						key={name}
						className="grid items-center grid-cols-[1fr_40%_2rem] gap-4 text-sm border-b py-3 hover:bg-muted/50"
					>
						<span>{name}</span>
						<div className="bg-muted h-1.5">
							<div className="h-full bg-muted-foreground" style={{ width: `${(100 * count) / rows.length}%` }} />
						</div>
						<span className="text-right tabular-nums">{number(count)}</span>
					</Link>
				))}
				{!rivals.length && m.no_gaps()}
			</div>
		</div>
	);
}
