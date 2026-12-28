import { IconArrowDownRight, IconArrowUpRight, IconInfoCircle } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { cn } from "@workspace/ui/lib/utils";
import { Area, AreaChart, Tooltip as ChartTooltip, ResponsiveContainer, YAxis } from "recharts";
import { useBrandParams } from "@/hooks/use-route-params";
import { formatShortDate } from "@/lib/chart-utils";
import { type LandscapeMetric, lowerIsBetter } from "@/lib/landscape";
import { GRADE_COLORS, type Grade, METRIC_META } from "@/lib/overview-metrics";
import { m } from "@/paraglide/messages";
import type { OverviewCard } from "@/server/dashboard";

function Change({ metric, change }: { metric: LandscapeMetric; change: number | null }) {
	const meta = METRIC_META[metric];
	if (change === null || Math.abs(change) < 0.005) return null;
	const improved = lowerIsBetter(metric) ? change < 0 : change > 0;
	const Icon = improved ? IconArrowUpRight : IconArrowDownRight;
	return (
		<span
			className={cn("inline-flex items-center font-mono text-xs", improved ? "text-success" : "text-danger")}
			title={m.change_over_selected_period()}
		>
			<Icon className="size-3.5" />
			{meta.formatChange(change)}
		</span>
	);
}

function PointTooltip({
	active,
	payload,
	metric,
}: {
	active?: boolean;
	payload?: { payload: { date: string; value: number | null } }[];
	metric: LandscapeMetric;
}) {
	const point = payload?.[0]?.payload;
	if (!active || !point || point.value === null) return null;
	return (
		<div className="whitespace-nowrap border bg-popover px-2 py-1 text-xs shadow-md">
			<span className="text-muted-foreground">{formatShortDate(point.date)}</span>
			<span className="ml-2 font-mono tabular-nums">{METRIC_META[metric].format(point.value)}</span>
		</div>
	);
}

export function HeadlineCard({
	metric,
	card,
	rank,
	loading,
}: {
	metric: LandscapeMetric;
	card?: OverviewCard;
	rank: number;
	loading: boolean;
}) {
	const meta = METRIC_META[metric];
	const params = useBrandParams();
	const grade: Grade | null = card?.value == null ? null : meta.grade(card.value, rank);
	const color = grade ? GRADE_COLORS[grade] : null;
	return (
		// The whole cell leads to the measure's page; the chart's tooltip still works on hover.
		<Link
			to={meta.page}
			params={params}
			aria-label={m.label_view_details({ label: meta.label })}
			className="flex min-w-0 flex-col bg-card hover:bg-muted/40 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring"
		>
			<div className="px-4 pt-3.5">
				<div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
					{meta.label}
					<Tooltip>
						<TooltipTrigger aria-label={m.about_label({ label: meta.label })} className="opacity-60 hover:opacity-100">
							<IconInfoCircle className="size-3.5" />
						</TooltipTrigger>
						<TooltipContent className="max-w-60">{meta.info}</TooltipContent>
					</Tooltip>
				</div>
				<div className="mt-1.5 flex h-8 items-baseline gap-2">
					{loading ? (
						<Skeleton className="h-7 w-20" />
					) : (
						<>
							<span className="font-mono text-2xl tracking-tight tabular-nums">
								{card?.value == null ? "—" : meta.format(card.value)}
							</span>
							<Change metric={metric} change={card?.change ?? null} />
						</>
					)}
				</div>
			</div>
			{/* Recharts forces an arrow cursor, which would make this part of the cell look unclickable. */}
			<div className="mt-2 h-16 [&_*]:cursor-pointer!">
				{card && color && (
					<ResponsiveContainer width="100%" height="100%">
						<AreaChart
							data={card.series}
							margin={{ top: 6, right: 0, bottom: 0, left: 0 }}
							baseValue={lowerIsBetter(metric) ? "dataMax" : "dataMin"}
						>
							<YAxis hide domain={["dataMin", "dataMax"]} reversed={lowerIsBetter(metric)} />
							<ChartTooltip
								cursor={{ stroke: color, strokeOpacity: 0.4 }}
								content={<PointTooltip metric={metric} />}
								// Pinned to the top of the chart: the page clips anything that hangs below it.
								position={{ y: 0 }}
								offset={12}
							/>
							<Area
								dataKey="value"
								type="monotone"
								stroke={color}
								strokeWidth={1.5}
								fill={color}
								fillOpacity={0.1}
								activeDot={{ r: 3.5, fill: color, strokeWidth: 0 }}
								connectNulls
								isAnimationActive={false}
							/>
						</AreaChart>
					</ResponsiveContainer>
				)}
			</div>
		</Link>
	);
}
