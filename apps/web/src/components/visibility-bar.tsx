import { IconInfoCircle } from "@tabler/icons-react";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { Area, AreaChart, Tooltip as ChartTooltip, ResponsiveContainer, YAxis } from "recharts";
import { RichMessage } from "@/components/rich-message";
import { formatShortDate, getDaysFromLookback } from "@/lib/chart-utils";
import type { LookbackPeriod } from "@/lib/lookback";
import { GRADE_COLORS, METRIC_META } from "@/lib/overview-metrics";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

interface VisibilityTimeSeriesPoint {
	date: string;
	visibility: number | null;
}

interface VisibilityBarProps {
	currentVisibilityPct: number;
	totalRuns: number;
	totalPrompts: number;
	totalCitations: number;
	visibilityTimeSeries: VisibilityTimeSeriesPoint[];
	lookback: LookbackPeriod;
	isLoading?: boolean;
}

function PointTooltip({
	active,
	payload,
}: {
	active?: boolean;
	payload?: { payload: { date: string; visibility: number | null } }[];
}) {
	const point = payload?.[0]?.payload;
	if (!active || !point || point.visibility === null) return null;
	return (
		<div className="whitespace-nowrap border bg-popover px-2 py-1 text-xs shadow-md">
			<span className="text-muted-foreground">{formatShortDate(point.date)}</span>
			<span className="ml-2 font-medium tabular-nums">{Math.round(point.visibility)}%</span>
		</div>
	);
}

export function VisibilityBar({
	currentVisibilityPct,
	totalRuns,
	totalPrompts,
	totalCitations,
	visibilityTimeSeries,
	lookback,
	isLoading = false,
}: VisibilityBarProps) {
	if (isLoading) {
		return <VisibilityBarSkeleton />;
	}

	// Don't render if no data
	if (totalRuns === 0) {
		return null;
	}

	const color = GRADE_COLORS[METRIC_META.visibility.grade(currentVisibilityPct / 100, 1)];
	// A week or less is too few points for the sparkline to read as a trend.
	const showChart = getDaysFromLookback(lookback) > 7;

	const chartData = visibilityTimeSeries.map((point) => ({
		date: point.date,
		value: point.visibility ?? 0,
		visibility: point.visibility,
	}));

	return (
		<div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border bg-card px-4 py-2">
			{/* Left side: visibility + chart + info */}
			<div className="flex items-center gap-2 min-w-0 shrink-0">
				<span className="whitespace-nowrap text-sm">
					<span className="font-mono text-base tabular-nums">{currentVisibilityPct}%</span>{" "}
					<span className="text-muted-foreground">{m.visibility()}</span>
				</span>

				{showChart && (
					<div className="w-24 h-6 hidden sm:block shrink-0">
						<ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 1, height: 1 }}>
							<AreaChart data={chartData} margin={{ top: 2, right: 0, left: 0, bottom: 2 }}>
								<YAxis domain={[0, "auto"]} hide />
								<ChartTooltip
									cursor={{ stroke: color, strokeOpacity: 0.4 }}
									content={<PointTooltip />}
									allowEscapeViewBox={{ x: true, y: true }}
									wrapperStyle={{ zIndex: 50 }}
									isAnimationActive={false}
								/>
								<Area
									type="monotone"
									dataKey="value"
									stroke={color}
									fill={color}
									fillOpacity={0.1}
									strokeWidth={1.5}
									dot={false}
									activeDot={{ r: 2.5, fill: color, strokeWidth: 0 }}
									isAnimationActive={false}
									connectNulls
								/>
							</AreaChart>
						</ResponsiveContainer>
					</div>
				)}

				<Tooltip>
					<TooltipTrigger render={<IconInfoCircle className="size-3.5 shrink-0 cursor-help text-muted-foreground" />} />
					<TooltipContent side="bottom" className="max-w-xs text-sm">
						{m.ai_visibility_tooltip({ totalPrompts })}
					</TooltipContent>
				</Tooltip>
			</div>

			{/* Right side: stats */}
			<div className="flex items-center gap-x-4 whitespace-nowrap text-xs text-muted-foreground sm:text-sm">
				<span>
					<RichMessage
						message={m.prompts_count}
						inputs={{ count: totalPrompts, formatted: totalPrompts.toLocaleString(getLocale()) }}
						tags={{ count: (children) => <span className="font-mono text-foreground tabular-nums">{children}</span> }}
					/>
				</span>
				<span>
					<RichMessage
						message={m.runs_count}
						inputs={{ count: totalRuns, formatted: totalRuns.toLocaleString(getLocale()) }}
						tags={{ count: (children) => <span className="font-mono text-foreground tabular-nums">{children}</span> }}
					/>
				</span>
				<span>
					<RichMessage
						message={m.citations_count}
						inputs={{ count: totalCitations, formatted: totalCitations.toLocaleString(getLocale()) }}
						tags={{ count: (children) => <span className="font-mono text-foreground tabular-nums">{children}</span> }}
					/>
				</span>
			</div>
		</div>
	);
}

export function VisibilityBarSkeleton() {
	return (
		<div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 min-h-10 border bg-card px-4 py-2">
			<div className="flex items-center gap-3">
				<Skeleton className="h-6 sm:h-7 w-36" />
				<Skeleton className="h-6 w-24 hidden sm:block" />
			</div>
			<div className="flex items-center gap-x-3">
				<Skeleton className="h-4 sm:h-5 w-16" />
				<Skeleton className="h-4 sm:h-5 w-14" />
				<Skeleton className="h-4 sm:h-5 w-20" />
			</div>
		</div>
	);
}

export function VisibilityBarEmpty() {
	return (
		<div className="flex items-center min-h-10 border bg-card px-4 py-2">
			<span className="text-sm text-muted-foreground">{m.no_visibility_data_for()}</span>
		</div>
	);
}
