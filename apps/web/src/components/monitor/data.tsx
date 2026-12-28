import { useQuery } from "@tanstack/react-query";
import { useSearch } from "@tanstack/react-router";
import { getModelMeta } from "@workspace/config/models";
import { ModelIcon } from "@workspace/ui/brand/model-icon";
import { cn } from "@workspace/ui/lib/utils";
import type { ReactNode } from "react";
import { BRAND_ROUTE_ID } from "@/lib/route-subject";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { type Answer, readMonitor } from "@/server/monitor";

export function useMonitor(project?: string, history = false, query?: string) {
	const data = { project, history, query: query?.slice(0, 500) };
	return useQuery({
		queryKey: ["monitor", data] as const,
		queryFn: () => readMonitor({ data }),
		staleTime: 30000,
		refetchOnWindowFocus: false,
		placeholderData: (previous, previousQuery) =>
			previousQuery?.queryKey[1]?.project === project ? previous : undefined,
	});
}

export function useFilters() {
	return useSearch({ from: BRAND_ROUTE_ID });
}

export function number(value: number) {
	return value.toLocaleString(getLocale());
}
export function stamp(at: string) {
	return new Date(at).toLocaleString(getLocale(), {
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
	});
}
export function engineName(model: string) {
	return getModelMeta(model).label.replace(/^Chatgpt/, "ChatGPT");
}

export function Engine({ model, compact = false }: { model: string; compact?: boolean }) {
	const meta = getModelMeta(model.split("-")[0]);
	return (
		<span className="inline-flex items-center gap-1.5" title={engineName(model)}>
			<ModelIcon
				iconId={meta.iconId === "generic" ? getModelMeta(model).iconId : meta.iconId}
				className="size-4 shrink-0"
			/>
			<span className={cn(compact && "sr-only")}>{engineName(model)}</span>
		</span>
	);
}
export function Status({ error }: { error: boolean }) {
	return (
		<p role="status" className="py-8 text-sm text-muted-foreground">
			{error ? m.couldnt_load_answers() : m.loading()}
		</p>
	);
}
export function Heading({ title, children, note }: { title: string; children?: ReactNode; note?: string }) {
	return (
		<div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 mb-6">
			<h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
			{children}
			{note && <p className="col-span-2 text-[13px] text-muted-foreground text-pretty">{note}</p>}
		</div>
	);
}
export function rankRivals(rows: Answer[]) {
	const counts = new Map<string, number>();
	for (const row of rows) for (const name of new Set(row.rivals)) counts.set(name, (counts.get(name) ?? 0) + 1);
	return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
export function Rate({ rows }: { rows: Answer[] }) {
	const named = rows.filter((a) => a.named).length;
	const percent = rows.length ? named / rows.length : 0;
	return (
		<span className="flex items-center gap-2 tabular-nums">
			<span className={cn("w-10 font-medium", named > 0 && "text-brand")}>
				{rows.length ? percent.toLocaleString(getLocale(), { style: "percent" }) : "–"}
			</span>
			<span className="hidden @lg:block w-20 h-1.5 bg-muted rounded-xs overflow-hidden">
				<span className="block h-full bg-brand" style={{ width: `${percent * 100}%` }} />
			</span>
			<span className={cn("w-14 text-[13px] text-right", named ? "text-brand font-medium" : "text-muted-foreground")}>
				{number(named)} / {number(rows.length)}
			</span>
		</span>
	);
}
export const tableStyle =
	"block border-b [&_td]:p-0 [&_td]:whitespace-normal [&_th]:px-0 [&_th]:h-auto [&_th]:whitespace-normal [&_tr]:w-full [&_td]:[overflow-wrap:anywhere]";
export const rowStyle =
	"grid gap-4 items-center border-b px-3 py-3.5 text-sm hover:bg-muted/50 focus-visible:bg-muted transition-colors duration-100";
export const columnStyle =
	"grid gap-4 items-center bg-muted/50 text-xs font-medium text-muted-foreground px-3 py-2.5 border-y";
export const subsection = "font-semibold tracking-tight text-base mb-3";
