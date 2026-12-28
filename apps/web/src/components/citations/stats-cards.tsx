import { IconInfoCircle } from "@tabler/icons-react";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { cn } from "@workspace/ui/lib/utils";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

function StatCard({
	title,
	tooltip,
	value,
	className,
}: {
	title: string;
	tooltip: React.ReactNode;
	value: React.ReactNode;
	className?: string;
}) {
	return (
		<Card className={cn("gap-1.5 py-4", className)}>
			<CardHeader className="gap-0">
				<CardTitle className="text-sm font-normal text-muted-foreground flex items-center gap-1.5">
					{title}
					<Tooltip>
						<TooltipTrigger render={<IconInfoCircle className="h-3.5 w-3.5 cursor-help" />} />
						<TooltipContent className="max-w-xs text-sm font-normal">{tooltip}</TooltipContent>
					</Tooltip>
				</CardTitle>
			</CardHeader>
			<CardContent>
				<div className="font-mono text-2xl tracking-tight tabular-nums">{value}</div>
			</CardContent>
		</Card>
	);
}

export function CitationStatsCards({
	brandShare,
	uniqueDomains,
	totalCitations,
}: {
	brandShare: number;
	uniqueDomains: number;
	totalCitations: number;
}) {
	return (
		<div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
			<StatCard
				title={m.brand_citation_share()}
				className="col-span-2 sm:col-span-1"
				tooltip={m.the_percentage_of_all()}
				value={`${brandShare}%`}
			/>
			<StatCard
				title={m.unique_domains()}
				tooltip={m.the_number_of_distinct()}
				value={uniqueDomains.toLocaleString(getLocale())}
			/>
			{/* Kept deliberately simple: the user doesn't need the Google AI Mode
			    search/shopping nuance. Those surfaces aren't citations in the
			    traditional sense (they point back into Google's own product/search
			    results, not an external domain w.r.t. the model), so they're
			    excluded from this count and broken out in the Google Shopping card. */}
			<StatCard
				title={m.total_citations()}
				tooltip={m.the_total_external_websites()}
				value={totalCitations.toLocaleString(getLocale())}
			/>
		</div>
	);
}
