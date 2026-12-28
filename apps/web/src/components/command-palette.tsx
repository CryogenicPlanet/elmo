import { IconFilterOff, IconMessage2, IconPlus, IconSearch, IconStatusChange } from "@tabler/icons-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useQuery } from "@tanstack/react-query";
import { type LinkProps, useHydrated, useLocation, useRouter } from "@tanstack/react-router";
import { brandLinkParams, orgLinkParams } from "@workspace/lib/app-urls";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@workspace/ui/components/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@workspace/ui/components/dialog";
import { Kbd } from "@workspace/ui/components/kbd";
import {
	SidebarGroup,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@workspace/ui/components/sidebar";
import { type ReactNode, useState } from "react";
import { answersPath, settings, views } from "@/components/monitor/paths";
import type { NavGroup } from "@/components/nav-main";
import { SiteIcon } from "@/components/site-icon";
import { useDeploymentFeatures, useDeploymentMode } from "@/hooks/use-deployment-features";
import {
	CLEARED_FILTERS,
	hasActiveFilters,
	useFilterNavigate,
	validateBrandFilterSearch,
} from "@/hooks/use-list-filters";
import { useOrganizations } from "@/hooks/use-organizations";
import { promptNamesQuery } from "@/hooks/use-prompts-summary";
import { useViewer } from "@/hooks/use-route-context";
import { adminNavItems } from "@/lib/admin-nav";
import { brandNavGroups, organizationNavGroups } from "@/lib/shell-nav";
import type { ShellScope } from "@/lib/shell-scope";
import { m } from "@/paraglide/messages";

const PROMPT_SEARCH_MIN_LENGTH = 2;

// cmdk's default fuzzy scoring matches scattered letters, which buries a page under hundreds of prompts.
function matchesEveryWord(value: string, search: string, keywords: string[] = []): number {
	const text = [value, ...keywords].join(" ").toLowerCase();
	return search
		.toLowerCase()
		.split(/\s+/)
		.every((word) => text.includes(word))
		? 1
		: 0;
}

export function CommandPalette({ scope }: { scope: ShellScope }) {
	const hydrated = useHydrated();
	const { setOpenMobile } = useSidebar();
	const [open, setOpen] = useState(false);
	const close = () => {
		setOpen(false);
		setOpenMobile(false);
	};
	useHotkey("Mod+K", () => setOpen((current) => !current));

	return (
		<>
			<SidebarGroup className="border-b border-sidebar-border">
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton onClick={() => setOpen(true)} className="text-muted-foreground">
							<IconSearch />
							<span>{m.search()}</span>
							{hydrated && <Kbd className="ml-auto">{/mac/i.test(navigator.platform) ? "⌘K" : m.ctrl_k()}</Kbd>}
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarGroup>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent showCloseButton={false} className="top-[18%] translate-y-0 overflow-hidden p-0 sm:max-w-xl">
					<DialogTitle className="sr-only">{m.search()}</DialogTitle>
					<DialogDescription className="sr-only">{m.jump_to_page_brand()}</DialogDescription>
					<Command filter={matchesEveryWord}>
						<PaletteItems scope={scope} onClose={close} />
					</Command>
				</DialogContent>
			</Dialog>
		</>
	);
}

function projectGroups({ brand, organization }: ShellScope, local: boolean): NavGroup[] {
	if (!brand || !organization) return [];
	if (!local) return brandNavGroups(organization, brand);
	const pages = brand.onboarded ? [...views, ...settings] : views.slice(0, 1);
	return [
		{
			label: brand.name,
			items: pages.map((page) => ({
				title: page.to === settings[2].to ? m.edit_questions() : page.label(),
				link: { to: page.to, params: brandLinkParams(organization, brand) },
			})),
		},
	];
}

function PaletteItems({ scope, onClose }: { scope: ShellScope; onClose: () => void }) {
	const router = useRouter();
	const search = useLocation({ select: (location) => location.search as Record<string, unknown> });
	const setFilters = useFilterNavigate();
	const { data: organizations } = useOrganizations();
	const features = useDeploymentFeatures();
	const mode = useDeploymentMode();
	const { isAdmin, hasReportAccess } = useViewer();
	const [query, setQuery] = useState("");

	const { organization, brand } = scope;
	const { data: prompts = [] } = useQuery({
		...promptNamesQuery(brand?.id ?? ""),
		enabled: !!organization && !!brand?.onboarded,
	});

	const go = (link: LinkProps) => {
		onClose();
		router.navigate(link);
	};

	const otherBrands = organizations.flatMap((owner) =>
		owner.brands.filter((candidate) => candidate.id !== brand?.id).map((candidate) => ({ owner, candidate })),
	);
	const pageGroups: NavGroup[] = [
		...projectGroups(scope, mode === "local"),
		...(organization ? organizationNavGroups(organization, features, mode) : []),
		{
			label: m.admin(),
			items: adminNavItems({
				isAdmin,
				hasReportAccess,
				reportsEnabled: features?.reportGeneration ?? true,
				accounts: features?.accounts ?? true,
			}),
		},
	];
	const newProject = mode === "local" ? m.new_project() : m.new_brand();
	const home = mode === "local" ? m.all_projects() : m.view_all_brands();
	const filtered = hasActiveFilters(validateBrandFilterSearch(search));
	const searchesPrompts = query.trim().length >= PROMPT_SEARCH_MIN_LENGTH;

	return (
		<>
			<CommandInput
				value={query}
				onValueChange={setQuery}
				placeholder={mode === "local" ? m.search_projects() : m.search_pages_brands_and()}
			/>
			<CommandList className="max-h-[min(26rem,60vh)]">
				<CommandEmpty>{m.no_results_found()}</CommandEmpty>
				{otherBrands.length > 0 && (
					<CommandGroup heading={mode === "local" ? m.projects() : m.switch_brand()}>
						{otherBrands.map(({ owner, candidate }) => (
							<PaletteItem
								key={candidate.id}
								value={`${candidate.name} ${owner.name}`}
								keywords={[candidate.website]}
								icon={<SiteIcon name={candidate.name} domain={candidate.website} size="xs" />}
								hint={organizations.length > 1 ? owner.name : undefined}
								onSelect={() => go({ to: "/app/org/$org/brand/$brand", params: brandLinkParams(owner, candidate) })}
							>
								{candidate.name}
							</PaletteItem>
						))}
					</CommandGroup>
				)}
				<CommandGroup heading={m.go_to_page()}>
					{pageGroups.flatMap((group) =>
						group.items.map((item) => (
							<PaletteItem
								key={`${group.label}:${item.title}`}
								value={`${item.title} ${group.label}`}
								icon={item.icon && <item.icon />}
								hint={group.label}
								onSelect={() => go(item.link)}
							>
								{item.title}
							</PaletteItem>
						)),
					)}
				</CommandGroup>
				{searchesPrompts && organization && brand && prompts.length > 0 && (
					<CommandGroup heading={mode === "local" ? m.questions() : m.open_prompt()}>
						{prompts.map((prompt) => (
							<PaletteItem
								key={prompt.id}
								value={prompt.value}
								keywords={prompt.tags}
								icon={<IconMessage2 />}
								onSelect={() =>
									go({
										...(mode === "local"
											? {
													to: answersPath,
													search: { question: prompt.id },
													params: brandLinkParams(organization, brand),
												}
											: {
													to: "/app/org/$org/brand/$brand/prompts/$promptId",
													params: { ...brandLinkParams(organization, brand), promptId: prompt.id },
												}),
									})
								}
							>
								{prompt.value}
							</PaletteItem>
						))}
					</CommandGroup>
				)}
				<CommandGroup heading={m.actions()}>
					{filtered && (
						<PaletteItem
							value={m.clear_filters()}
							keywords={[m.reset()]}
							icon={<IconFilterOff />}
							onSelect={() => {
								onClose();
								setFilters(CLEARED_FILTERS);
							}}
						>
							{m.clear_filters()}
						</PaletteItem>
					)}
					{organization?.brandCreation.kind === "allowed" && (
						<PaletteItem
							value={newProject}
							keywords={[m.create_add()]}
							icon={<IconPlus />}
							onSelect={() => go({ to: "/app/org/$org/new", params: orgLinkParams(organization) })}
						>
							{newProject}
						</PaletteItem>
					)}
					<PaletteItem value={home} icon={<IconStatusChange />} onSelect={() => go({ to: "/app" })}>
						{home}
					</PaletteItem>
				</CommandGroup>
			</CommandList>
		</>
	);
}

function PaletteItem({
	value,
	keywords,
	icon,
	hint,
	onSelect,
	children,
}: {
	value: string;
	keywords?: string[];
	icon?: ReactNode;
	hint?: string;
	onSelect: () => void;
	children: ReactNode;
}) {
	return (
		<CommandItem value={value} keywords={keywords} onSelect={onSelect} className="cursor-pointer">
			{icon}
			<span className="truncate">{children}</span>
			{hint && <span className="ml-auto shrink-0 pl-4 text-xs text-muted-foreground">{hint}</span>}
		</CommandItem>
	);
}
