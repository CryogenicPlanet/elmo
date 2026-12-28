import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@workspace/ui/components/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Sheet, SheetContent, SheetTitle } from "@workspace/ui/components/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui/components/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { cn } from "@workspace/ui/lib/utils";
import { motion, useReducedMotion } from "framer-motion";
import {
	ArrowUpRight,
	Check,
	ChevronDown,
	ChevronRight,
	ChevronUp,
	Cpu,
	Link2,
	ListFilter,
	Minus,
	Pencil,
	Search,
	X,
} from "lucide-react";
import { ResponseMarkdown } from "@/components/response-markdown";
import { useBrandId } from "@/hooks/use-brand-id";
import { useFilterNavigate } from "@/hooks/use-list-filters";
import { useBrandParams } from "@/hooks/use-route-params";
import { UNAVAILABLE_SENTINEL } from "@/lib/fanout-analysis";
import { m } from "@/paraglide/messages";
import { type Answer, readAnswer, type Source } from "@/server/monitor";
import {
	columnStyle,
	Engine,
	engineName,
	Heading,
	number,
	rankRivals,
	rowStyle,
	Status,
	stamp,
	subsection,
	tableStyle,
	useFilters,
	useMonitor,
} from "./data";
import { answersPath, settings } from "./paths";

export function SearchField({ label }: { label: string }) {
	const { q } = useFilters();
	const update = useFilterNavigate();
	return (
		<InputGroup className="flex-1 min-w-40 sm:flex-none sm:w-72">
			<InputGroupAddon>
				<Search />
			</InputGroupAddon>
			<InputGroupInput
				type="search"
				maxLength={500}
				value={q ?? ""}
				onChange={(e) => update({ q: e.target.value || undefined })}
				placeholder={label}
				aria-label={label}
			/>
		</InputGroup>
	);
}

function Filters({ models }: { models?: string[] }) {
	const { model, result } = useFilters();
	const update = useFilterNavigate();
	const choices = [
		{ value: "all", label: m.all_results() },
		{ value: "yes", label: m.named() },
		{ value: "no", label: m.not_named() },
		{ value: "gap", label: m.competitor_only() },
	];
	return (
		<div className={cn("flex gap-2 flex-wrap", models && "mb-4 max-sm:[&>[data-slot=input-group]]:basis-full")}>
			<SearchField label={models ? m.search_answers() : m.search_questions()} />
			{models && (
				<Select value={model ?? "all"} onValueChange={(v) => update({ model: v && v !== "all" ? v : undefined })}>
					<SelectTrigger aria-label={m.engines()} className="text-[13px]">
						<Cpu />
						<SelectValue>{model ? engineName(model) : m.all_engines()}</SelectValue>
					</SelectTrigger>
					<SelectContent align="start">
						<SelectItem value="all">{m.all_engines()}</SelectItem>
						{models.map((key) => (
							<SelectItem key={key} value={key}>
								<Engine model={key} />
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			)}
			<Select
				value={result ?? "all"}
				items={choices}
				onValueChange={(v) => update({ result: v && v !== "all" ? v : undefined })}
			>
				<SelectTrigger aria-label={m.visibility()} className="text-[13px]">
					<ListFilter />
					<SelectValue />
				</SelectTrigger>
				<SelectContent align="start">
					{choices.map((c) => (
						<SelectItem value={c.value} key={c.value}>
							{c.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
		</div>
	);
}
function matches(rows: Answer[], result?: string) {
	if (result === "yes") return rows.some((a) => a.named);
	if (result === "no" || result === "gap")
		return rows.length > 0 && !rows.some((a) => a.named) && (result !== "gap" || rows.some((a) => a.rivals.length));
	return true;
}

export function Questions() {
	const project = useBrandId();
	const params = useBrandParams();
	const { data, isError } = useMonitor(project);
	const { q, result } = useFilters();
	if (!data) return <Status error={isError} />;
	const models = [...new Set(data.answers.map((a) => a.model))].sort();
	const questions = data.questions.flatMap((question) => {
		const rows = data.answers.filter((a) => a.question === question.id);
		return matches(rows, result) && question.value.toLowerCase().includes(q?.toLowerCase() ?? "")
			? [{ question, rows }]
			: [];
	});
	const grid = "grid-cols-1 @4xl:grid-cols-[1fr_44%_17%]";
	const cells = "flex flex-wrap gap-y-2 text-xs";
	const cell = "flex-1 flex items-center justify-center min-w-14 text-center";
	return (
		<>
			<Heading title={m.questions()} note={m.latest_per_engine()}>
				<Link to={settings[2].to} params={params} className={buttonVariants({ variant: "outline", size: "sm" })}>
					<Pencil />
					{m.edit_questions()}
				</Link>
			</Heading>
			<div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
				<Filters />
				<div className="text-xs text-muted-foreground flex gap-5 items-center">
					<span className="flex gap-1 items-center">
						<Check className="size-4 text-brand" />
						{m.named()}
					</span>
					<span className="flex gap-1 items-center">
						<Minus className="size-4" />
						{m.not_named()}
					</span>
					· {m.no_answer()}
				</div>
			</div>
			<Table className={tableStyle}>
				<TableHeader className="block">
					<TableRow className={cn(columnStyle, grid, "hidden @4xl:grid")}>
						<TableHead>{m.question()}</TableHead>
						<TableHead className={cells}>
							{models.map((model) => (
								<span className={cell} key={model}>
									<span className="flex flex-col items-center gap-1">
										<Engine model={model} compact />
										{engineName(model)}
									</span>
								</span>
							))}
						</TableHead>
						<TableHead>{m.competitors()}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody className="block">
					{questions.map(({ question, rows }) => (
						<TableRow key={question.id} className={cn(rowStyle, grid, "px-0 @4xl:px-3")}>
							<TableCell>
								<Link
									to={answersPath}
									params={params}
									search={{ question: question.id }}
									className="hover:underline font-medium"
								>
									{question.value}
								</Link>
							</TableCell>
							<TableCell className={cells}>
								{models.map((model) => {
									const a = rows.find((r) => r.model === model);
									const label =
										engineName(model) +
										" · " +
										(a ? (a.named ? m.named() : m.not_named()) + " · " + stamp(a.at) : m.no_answer());
									return a ? (
										<Link
											key={model}
											to={answersPath}
											params={params}
											search={{ question: question.id, answer: a.id }}
											aria-label={label}
											title={label}
											className={cn(cell, "gap-1 flex-col hover:bg-muted py-1 rounded-sm")}
										>
											<span className="@4xl:hidden text-[11px] text-muted-foreground">
												{engineName(model).split(" ").at(-1)}
											</span>
											{a.named ? (
												<Check className="size-5 bg-brand/15 rounded-sm p-0.5 text-brand" />
											) : (
												<Minus className="size-4 text-muted-foreground" />
											)}
										</Link>
									) : (
										<span
											key={model}
											title={label}
											className={cn(cell, "flex-col text-muted-foreground gap-1 text-[11px]")}
										>
											<span className="@4xl:hidden">{engineName(model).split(" ").at(-1)}</span>·
										</span>
									);
								})}
							</TableCell>
							<TableCell className="text-[13px] text-muted-foreground empty:hidden @4xl:empty:block">
								{rankRivals(rows)
									.map((r) => r[0])
									.join(", ")}
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			{!questions.length && <p className="py-6 text-sm">{m.no_results_found()}</p>}
		</>
	);
}

const answerGrid = "grid-cols-[1fr_auto] gap-y-1 @4xl:gap-4 @4xl:grid-cols-[14%_1fr_14%_18%_7%_16px]";
export function Answers() {
	const project = useBrandId();
	const params = useBrandParams();
	const filters = useFilters();
	const { model, result, q, question, answer, pageUrl, rival } = filters;
	const reduce = useReducedMotion();
	const update = useFilterNavigate();
	const { data, isError } = useMonitor(project, true, q);
	if (!data) return <Status error={isError} />;
	const prompts = new Map(data.questions.map((p) => [p.id, p.value]));
	const models = [...new Set([...data.answers.map((a) => a.model), ...(model ? [model] : [])])].sort();
	const rows = data.answers.filter(
		(a) =>
			(!rival || a.rivals.includes(rival)) &&
			(!model || model === a.model) &&
			(!question || a.question === question) &&
			matches([a], result) &&
			(!pageUrl || a.sources.some((s) => s.url === pageUrl)),
	);
	const index = rows.findIndex((a) => a.id === answer);
	const open = rows[index];
	const topRival = question && !rows.some((a) => a.named) ? rankRivals(rows)[0]?.[0] : undefined;
	const reference = topRival ? rows.find((row) => row.rivals.includes(topRival) && row.sources.length) : undefined;
	return (
		<>
			<Heading title={m.answers()} note={m.last_month_answers()} />
			<Filters models={models} />
			{(question || pageUrl || rival) && (
				<Button
					variant="ghost"
					className="mb-4 h-auto max-w-full px-0 text-left whitespace-normal [overflow-wrap:anywhere]"
					onClick={() => update({ question: undefined, pageUrl: undefined, rival: undefined })}
				>
					<X className="size-4 shrink-0" />
					{rival ?? pageUrl ?? prompts.get(question ?? "")}
				</Button>
			)}
			{topRival && (
				<div className="mb-5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
					<span>{m.compare_with_rival({ rival: topRival })}</span>
					{reference && (
						<Link
							to={answersPath}
							params={params}
							search={{ ...filters, answer: reference.id }}
							className="font-medium text-foreground hover:underline"
						>
							{m.review_evidence()}
						</Link>
					)}
				</div>
			)}
			<Table className={tableStyle}>
				<TableHeader className="block">
					<TableRow className={cn(columnStyle, answerGrid, "hidden @4xl:grid")}>
						<TableHead>{m.engine()}</TableHead>
						<TableHead>{m.question()}</TableHead>
						<TableHead>{m.visibility()}</TableHead>
						<TableHead>{m.competitors()}</TableHead>
						<TableHead>{m.sources()}</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody className="block">
					{rows.map((a) => (
						<TableRow key={a.id} className={cn(rowStyle, answerGrid, "relative focus-within:bg-muted @max-4xl:px-0")}>
							<TableCell className="@max-4xl:col-span-2 flex @4xl:flex-col gap-1.5 items-center @4xl:items-start text-[13px]">
								<Engine model={a.model} />
								<span className="text-muted-foreground font-mono text-[11px]">{stamp(a.at)}</span>
							</TableCell>
							<TableCell className="@max-4xl:col-span-2">
								<Link
									to={answersPath}
									params={params}
									search={{ ...filters, answer: a.id }}
									resetScroll={false}
									className="after:absolute after:inset-0 after:z-10"
								>
									{prompts.get(a.question)}
								</Link>
							</TableCell>
							<TableCell>
								<Mention row={a} />
							</TableCell>
							<TableCell className="@max-4xl:row-start-4 @max-4xl:col-span-2 @max-4xl:empty:hidden text-[13px] text-muted-foreground">
								{a.rivals.slice(0, 2).join(", ")}
								{a.rivals.length > 2 && ` +${number(a.rivals.length - 2)}`}
							</TableCell>
							<TableCell className="text-muted-foreground text-[13px]">
								<span className="inline-flex items-center gap-1.5 tabular-nums">
									<Link2 className="size-3.5 @4xl:hidden" />
									<span className="sr-only">{m.sources()} </span>
									{number(a.sources.length)}
								</span>
							</TableCell>
							<TableCell className="hidden @4xl:block">
								<ChevronRight className="size-4 text-muted-foreground" />
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			{!rows.length && <p className="py-6 text-sm">{m.no_results_found()}</p>}
			<Sheet
				open={!!open}
				onOpenChange={(v) => {
					if (!v) update({ answer: undefined });
				}}
			>
				{open && (
					<SheetContent
						render={
							<motion.div
								initial={reduce ? false : { x: 48, opacity: 0 }}
								animate={{ x: 0, opacity: 1 }}
								transition={{ duration: 0.18, ease: "easeOut" }}
							/>
						}
						className="w-full sm:max-w-2xl gap-0 data-open:animate-none transition-none"
					>
						<div className="flex items-center h-12 px-4 border-b gap-1 pr-12">
							<span className="text-xs tabular-nums text-muted-foreground mr-auto">
								{number(index + 1)} / {number(rows.length)}
							</span>
							<Button
								variant="ghost"
								size="icon"
								aria-label={m.previous()}
								disabled={!index}
								onClick={() => update({ answer: rows[index - 1].id })}
							>
								<ChevronUp />
							</Button>
							<Button
								variant="ghost"
								size="icon"
								aria-label={m.next()}
								disabled={index === rows.length - 1}
								onClick={() => update({ answer: rows[index + 1].id })}
							>
								<ChevronDown />
							</Button>
						</div>
						<Detail key={open.id} row={open} question={prompts.get(open.question) ?? ""} project={project} />
					</SheetContent>
				)}
			</Sheet>
		</>
	);
}
function Mention({ row }: { row: Answer }) {
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 text-[13px]",
				row.named ? "text-brand font-medium" : "text-muted-foreground",
			)}
		>
			{row.named ? <Check className="size-4" /> : <Minus className="size-4" />}
			{row.named ? m.named() : m.not_named()}
		</span>
	);
}
export function ExternalSource({ source }: { source: Source }) {
	return (
		<a
			href={/^https?:\/\//i.test(source.url) ? source.url : undefined}
			target="_blank"
			rel="noreferrer"
			className="flex items-center gap-2 text-sm py-2 break-words [overflow-wrap:anywhere] hover:underline"
			title={source.url}
		>
			{source.title || source.url}
			<ArrowUpRight className="size-4 shrink-0" />
		</a>
	);
}
function Detail({ row, question, project }: { row: Answer; question: string; project: string }) {
	const { data, isError } = useQuery({
		queryKey: ["answer", project, row.id],
		queryFn: () => readAnswer({ data: { project, id: row.id } }),
	});
	const queries = data?.queries.filter((q) => q !== UNAVAILABLE_SENTINEL) ?? [];
	const reduce = useReducedMotion();
	return (
		<Tabs defaultValue="answer" className="min-h-0 gap-0">
			<div className="px-5 pt-5">
				<div className="flex gap-3 items-center text-sm">
					<Engine model={row.model} />
					<span className="text-muted-foreground font-mono text-[11px]">{stamp(row.at)}</span>
				</div>
				<SheetTitle className="text-lg mt-3 [overflow-wrap:anywhere]">{question}</SheetTitle>
				<div className="flex flex-wrap gap-3 text-sm mt-3">
					<Mention row={row} />
					{row.rivals.join(", ")}
				</div>
				<TabsList className="mt-3">
					<TabsTrigger value="answer">{m.answer()}</TabsTrigger>
					<TabsTrigger value="sources">
						{m.sources()} <span className="text-muted-foreground">{number(row.sources.length)}</span>
					</TabsTrigger>
				</TabsList>
			</div>
			<TabsContent value="sources" className="overflow-y-auto p-5 min-h-0">
				<motion.div
					initial={reduce ? false : { opacity: 0 }}
					animate={{ opacity: 1 }}
					transition={{ duration: 0.12 }}
					className="divide-y"
				>
					{row.sources.map((s, i) => (
						<div className="py-2" key={s.url + i}>
							<span className="text-xs text-muted-foreground">{s.domain}</span>
							<ExternalSource source={s} />
						</div>
					))}
					{!row.sources.length && m.no_sources_recorded()}
				</motion.div>
			</TabsContent>
			<TabsContent
				value="answer"
				className="overflow-y-auto p-5 min-h-0 [&_hr]:my-5 [&_pre]:whitespace-pre-wrap [&_pre]:break-all"
			>
				{data === undefined ? (
					<Status error={isError} />
				) : (
					<motion.div
						initial={reduce ? false : { opacity: 0, y: 4 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.12 }}
					>
						{data?.text ? <ResponseMarkdown>{data.text}</ResponseMarkdown> : m.answer_text_unavailable()}
						{queries.length > 0 && (
							<div className="mt-6">
								<h3 className={subsection}>{m.query_fan_out()}</h3>
								{queries.map((query) => (
									<p key={query} className="text-sm">
										{query}
									</p>
								))}
							</div>
						)}
						<p className="text-xs text-muted-foreground mt-5">{data?.version}</p>
					</motion.div>
				)}
			</TabsContent>
		</Tabs>
	);
}
