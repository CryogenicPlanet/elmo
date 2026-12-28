import { IconArrowDown, IconArrowUp, IconInfoCircle } from "@tabler/icons-react";
import { getModelMeta } from "@workspace/config/models";
import { ModelIcon } from "@workspace/ui/brand/model-icon";
import { Card, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { cn } from "@workspace/ui/lib/utils";
import { useState } from "react";
import { CompanyTrendChart } from "@/components/company-trend-chart";
import { SiteIcon } from "@/components/site-icon";
import { OTHERS_COLOR, useCompanyColors } from "@/lib/company-colors";
import {
	CHARTED_COMPETITORS,
	chartedCompanies,
	LANDSCAPE_METRICS,
	type Landscape,
	type LandscapeCompany,
	type LandscapeMetric,
	lowerIsBetter,
	sortByMetric,
} from "@/lib/landscape";
import { METRIC_META } from "@/lib/overview-metrics";
import { m } from "@/paraglide/messages";

/** The headline cards define each measure for the brand alone; here it applies to every company. */
const MEASURE_INFO: Record<LandscapeMetric, () => string> = {
	visibility: m.visibility_is_share_of,
	share: m.share_of_voice_is_each,
	sentiment: m.sentiment_is_how_ai,
	position: m.position_is_where_each,
};

function LandscapeInfo({ metric }: { metric: LandscapeMetric }) {
	return (
		<Tooltip>
			<TooltipTrigger
				aria-label={m.about_competitive_landscape()}
				className="text-muted-foreground opacity-60 hover:opacity-100"
			>
				<IconInfoCircle className="size-3.5" />
			</TooltipTrigger>
			<TooltipContent className="max-w-72 space-y-1.5">
				<p>{MEASURE_INFO[metric]()}</p>
				<p>
					{m.the_chart_shows_how({
						short: METRIC_META[metric].short.toLowerCase(),
						competitorCount: CHARTED_COMPETITORS,
					})}
				</p>
			</TooltipContent>
		</Tooltip>
	);
}

/** One scale per measure for the grid's shading: the better the value, the deeper the shade. */
function shade(metric: LandscapeMetric, value: number, maxShare: number): number {
	if (metric === "position") return Math.max(0, Math.min(1, (4 - value) / 3));
	if (metric === "share") return maxShare > 0 ? value / maxShare : 0;
	return value;
}

function MetricTabs({ value, onChange }: { value: LandscapeMetric; onChange: (metric: LandscapeMetric) => void }) {
	return (
		<Tabs value={value} onValueChange={(next) => onChange(next as LandscapeMetric)}>
			<TabsList aria-label={m.measure()} className="px-4">
				{LANDSCAPE_METRICS.map((metric) => {
					const { abbr, short } = METRIC_META[metric];
					return (
						<TabsTrigger key={metric} value={metric}>
							{abbr && (
								<span className="sm:hidden" title={short}>
									{abbr}
								</span>
							)}
							<span className={abbr && "max-sm:hidden"}>{short}</span>
						</TabsTrigger>
					);
				})}
			</TabsList>
		</Tabs>
	);
}

const ALL_COLUMN = "all";

interface GridSort {
	/** `ALL_COLUMN` or a model id. */
	column: string;
	bestFirst: boolean;
}

function SortArrow({ active, descending }: { active: boolean; descending: boolean }) {
	const Arrow = descending ? IconArrowDown : IconArrowUp;
	// Hung off the label's left edge so the label stays centred over its column.
	return <Arrow className={cn("absolute top-1/2 right-full mr-0.5 size-3 -translate-y-1/2", !active && "invisible")} />;
}

/** Every company on one measure, overall and per model, best first unless a column header picks another order. */
export function ModelGrid({ landscape, metric }: { landscape: Landscape; metric: LandscapeMetric }) {
	const meta = METRIC_META[metric];
	const [sort, setSort] = useState<GridSort>({ column: ALL_COLUMN, bestFirst: true });
	// A model can drop out of the landscape when the filters change; its sort falls back to the overall figure.
	const column = sort.column === ALL_COLUMN || landscape.models.includes(sort.column) ? sort.column : ALL_COLUMN;
	const sortValue = (company: LandscapeCompany) =>
		column === ALL_COLUMN ? company.totals[metric] : (company.byModel[column]?.[metric] ?? null);
	const sign = (lowerIsBetter(metric) ? 1 : -1) * (sort.bestFirst ? 1 : -1);
	// Ties keep the overall order. Companies without a value go last either way.
	const rows = sortByMetric(landscape.companies, metric).sort((a, b) => {
		const x = sortValue(a);
		const y = sortValue(b);
		if (x === null || y === null) return x === null ? (y === null ? 0 : 1) : -1;
		return sign * (x - y);
	});
	const descending = sort.bestFirst !== lowerIsBetter(metric);
	const onSort = (next: string) =>
		setSort(column === next ? { column, bestFirst: !sort.bestFirst } : { column: next, bestFirst: true });
	const ariaSort = (key: string) => (column === key ? (descending ? "descending" : "ascending") : "none");
	const maxShare = Math.max(
		0,
		...landscape.companies.flatMap((c) => Object.values(c.byModel).map((v) => v.share ?? 0)),
	);
	return (
		<table className="w-full text-sm">
			<thead className="border-b">
				<tr className="text-xs text-muted-foreground">
					{/* Takes whatever width the panel has to spare, keeping the figures together on the right. */}
					<th className="py-2.5 pl-4">
						<span className="sr-only">{m.rank()}</span>
					</th>
					<th className="w-full py-2.5 pr-4 pl-3 text-left font-medium">{m.company()}</th>
					<th className="px-2 py-2.5 font-medium" aria-sort={ariaSort(ALL_COLUMN)}>
						<button
							type="button"
							onClick={() => onSort(ALL_COLUMN)}
							className={cn(
								"relative cursor-pointer hover:text-foreground",
								column === ALL_COLUMN && "text-foreground",
							)}
						>
							<SortArrow active={column === ALL_COLUMN} descending={descending} />
							{m.all()}
						</button>
					</th>
					{landscape.models.map((model) => {
						const { label, iconId } = getModelMeta(model);
						return (
							<th key={model} className="px-1 py-2.5 font-medium" aria-sort={ariaSort(model)}>
								<Tooltip>
									<TooltipTrigger
										onClick={() => onSort(model)}
										className="flex w-full cursor-pointer justify-center hover:text-foreground"
										aria-label={m.sort_by_label({ label })}
									>
										<span className="relative">
											<SortArrow active={column === model} descending={descending} />
											<ModelIcon iconId={iconId} className="size-4" />
										</span>
									</TooltipTrigger>
									<TooltipContent>{label}</TooltipContent>
								</Tooltip>
							</th>
						);
					})}
				</tr>
			</thead>
			<tbody>
				{rows.map((company, i) => (
					<tr
						key={company.name}
						className={cn("border-b border-border/60 last:border-0", company.isBrand && "bg-brand/5")}
					>
						{/* Counts the rows in whatever order the grid is sorted, so it always reads top to bottom. */}
						<td className="py-1.5 pl-4 text-right font-mono text-xs tabular-nums text-muted-foreground">{i + 1}</td>
						<td className="whitespace-nowrap py-1.5 pr-4 pl-3">
							<span className="flex items-center gap-2">
								<SiteIcon domain={company.domain ?? undefined} size="xs" />
								{/* Capped on phones so a long name doesn't push every figure out of view. */}
								<span
									className={cn(
										"max-w-28 truncate sm:max-w-none supports-[text-box:trim-both_cap_alphabetic]:py-1 [text-box:trim-both_cap_alphabetic]",
										company.isBrand && "font-medium",
									)}
								>
									{company.name}
								</span>
							</span>
						</td>
						<td className="px-2 py-1.5 text-center font-mono text-xs tabular-nums [text-box:trim-both_cap_alphabetic]">
							{company.totals[metric] === null ? "—" : meta.format(company.totals[metric])}
						</td>
						{landscape.models.map((model) => {
							const value = company.byModel[model]?.[metric] ?? null;
							return (
								<td key={model} className="px-1 py-1">
									<div
										className="w-12 py-1 text-center font-mono text-xs tabular-nums"
										style={{
											background:
												value === null
													? undefined
													: `color-mix(in oklab, var(--brand) ${Math.round(5 + shade(metric, value, maxShare) * 33)}%, transparent)`,
										}}
									>
										{value === null ? "—" : meta.format(value)}
									</div>
								</td>
							);
						})}
					</tr>
				))}
			</tbody>
		</table>
	);
}

export function CompetitiveLandscape({ landscape, loading }: { landscape?: Landscape; loading: boolean }) {
	const [metric, setMetric] = useState<LandscapeMetric>("visibility");
	const colors = useCompanyColors(landscape);
	const meta = METRIC_META[metric];
	return (
		<Card className="gap-0 py-0">
			<CardHeader className="flex items-center gap-2 px-4 pt-3.5 pb-1">
				<CardTitle className="text-sm">{m.competitive_landscape()}</CardTitle>
				<LandscapeInfo metric={metric} />
			</CardHeader>
			<MetricTabs value={metric} onChange={setMetric} />
			<div className="grid divide-y xl:grid-cols-2 xl:divide-x xl:divide-y-0">
				<div className="min-w-0 p-4">
					{loading || !landscape ? (
						<Skeleton className="h-[340px] w-full" />
					) : (
						<CompanyTrendChart
							dates={landscape.dates}
							companies={chartedCompanies(landscape, metric).map((c) => ({
								name: c.name,
								isBrand: c.isBrand,
								color: colors.get(c.name) ?? OTHERS_COLOR,
								values: c.series[metric],
							}))}
							format={meta.format}
							lowerIsBetter={lowerIsBetter(metric)}
							height={340}
						/>
					)}
				</div>
				<div className="min-w-0 overflow-x-auto">
					{loading || !landscape ? (
						<Skeleton className="m-4 h-[340px]" />
					) : (
						<ModelGrid landscape={landscape} metric={metric} />
					)}
				</div>
			</div>
		</Card>
	);
}
