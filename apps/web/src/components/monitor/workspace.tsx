import { Link, Outlet, useMatches } from "@tanstack/react-router";
import { brandLinkParams, orgLinkParams } from "@workspace/lib/app-urls";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarTrigger,
	useSidebar,
} from "@workspace/ui/components/sidebar";
import { cn } from "@workspace/ui/lib/utils";
import { MotionConfig, motion } from "framer-motion";
import { LayoutGrid, Plus, Settings2 } from "lucide-react";
import type { CSSProperties } from "react";
import { CommandPalette } from "@/components/command-palette";
import { SiteIcon } from "@/components/site-icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { useOrganizations } from "@/hooks/use-organizations";
import type { ShellScope } from "@/lib/shell-scope";
import { m } from "@/paraglide/messages";

import { projectPath, settings, views } from "./paths";

function useScreen() {
	return useMatches({ select: (matches) => matches.at(-1)?.fullPath });
}

function Projects({ scope }: { scope: ShellScope }) {
	const { data } = useOrganizations();
	const { setOpenMobile } = useSidebar();
	const path = useScreen();
	const current = [...views, ...settings].find((item) => item.to === path)?.to ?? projectPath;
	const close = () => setOpenMobile(false);
	const item = "flex items-center gap-2.5 px-2.5 h-9 rounded-md hover:bg-sidebar-accent text-sm";
	return (
		<Sidebar>
			<SidebarHeader className="p-3 pb-0">
				<Link
					to="/app"
					onClick={close}
					className="flex items-center gap-2 px-2 py-2 text-[26px] leading-none font-display font-medium tracking-tight"
				>
					<svg
						viewBox="0 0 17 11"
						className="w-8 -mt-1"
						fill="currentColor"
						aria-hidden="true"
						shapeRendering="crispEdges"
					>
						<path
							d="M0 5h2V4h1V3h2V2h7v1h2v1h1v1h2v1h-2v1h-1v1h-2v1H5V8H3V7H2V6H0zM3 5v1h1v1h2v1h5V7h2V6h1V5h-1V4h-2V3H6v1H4v1z"
							fillRule="evenodd"
						/>
						<path
							className="text-brand"
							d="M7 3h3v1h1v3h-1v1H7V7H6V4h1zM8 4H7v1h1zM8 0h1v1H8zM8 10h1v1H8zM3 1h1v1H3zM13 1h1v1h-1z"
							fillRule="evenodd"
						/>
					</svg>
					{m.elmo()}
				</Link>
			</SidebarHeader>
			<SidebarContent className="px-3 gap-1">
				<CommandPalette scope={scope} />
				<Link to="/app" onClick={close} className={cn(item, path === "/app/" && "bg-sidebar-accent font-medium")}>
					<LayoutGrid className="size-4" />
					{m.all_projects()}
				</Link>
				{data.map((org) => (
					<div key={org.id} className="space-y-0.5 mt-5">
						<div className="flex justify-between items-center h-8 pl-2.5 font-mono text-xs font-medium text-muted-foreground">
							{data.length > 1 ? org.name : m.projects()}
							{org.brandCreation.kind === "allowed" && (
								<Link
									to="/app/org/$org/new"
									params={orgLinkParams(org)}
									aria-label={m.new_project()}
									onClick={close}
									className="p-2 hover:text-foreground"
								>
									<Plus className="size-4" />
								</Link>
							)}
						</div>
						<SidebarMenu>
							{org.brands.map((brand) => (
								<SidebarMenuItem key={brand.id}>
									<SidebarMenuButton
										isActive={scope.brand?.id === brand.id}
										className={item}
										render={
											<Link
												to={brand.onboarded ? current : projectPath}
												params={brandLinkParams(org, brand)}
												onClick={close}
											/>
										}
									>
										<SiteIcon name={brand.name} domain={brand.website} />
										<span className="truncate">{brand.name}</span>
									</SidebarMenuButton>
								</SidebarMenuItem>
							))}
						</SidebarMenu>
					</div>
				))}
			</SidebarContent>
			<SidebarFooter className="flex-row items-center justify-between px-5 py-3 border-t text-xs text-muted-foreground">
				{m.theme()}
				<ThemeToggle />
			</SidebarFooter>
		</Sidebar>
	);
}

export function Workspace({ scope }: { scope: ShellScope }) {
	const { brand, organization } = scope;
	const params = brand && organization ? brandLinkParams(organization, brand) : null;
	const path = useScreen();
	const editing = settings.some((s) => s.to === path);
	return (
		<MotionConfig reducedMotion="user">
			<SidebarProvider className="project-workspace" style={{ "--sidebar-width": "14rem" } as CSSProperties}>
				<Projects scope={scope} />
				<SidebarInset className="min-w-0 overflow-clip bg-card">
					<header className="flex items-center h-14 gap-3 border-b px-4 md:px-6">
						<SidebarTrigger className="-ml-2" />
						{brand && params && (
							<>
								<Link to={projectPath} params={params} className="flex items-center gap-2 text-sm font-medium min-w-0">
									<SiteIcon name={brand.name} domain={brand.website} />
									<span className="truncate">{brand.name}</span>
								</Link>
								{brand.onboarded && (
									<>
										<nav className="hidden sm:flex ml-4 items-center h-full gap-5">
											{views.map((v) => (
												<Link
													key={v.to}
													to={v.to}
													params={params}
													className={cn(
														"relative text-sm h-full flex items-center border-b-2 text-muted-foreground hover:text-foreground",
														path?.replace(/\/$/, "") === v.to
															? "text-foreground border-transparent font-medium"
															: "border-transparent",
													)}
												>
													{v.label()}
													{path?.replace(/\/$/, "") === v.to && (
														<motion.span
															layoutId="active-view"
															transition={{ duration: 0.16, ease: "easeOut" }}
															className="absolute -bottom-0.5 h-0.5 inset-x-0 bg-brand"
														/>
													)}
												</Link>
											))}
										</nav>
										<Link
											to={settings[0].to}
											params={params}
											className={cn(
												"flex items-center text-sm gap-2 ml-auto text-muted-foreground hover:text-foreground",
												editing && "text-foreground",
											)}
											aria-label={m.settings()}
										>
											<Settings2 className="size-4" />
											<span className="hidden lg:inline">{m.settings()}</span>
										</Link>
									</>
								)}
							</>
						)}
						{!brand && (
							<Link to="/app" className="text-sm font-medium">
								{m.all_projects()}
							</Link>
						)}
					</header>
					{params && brand?.onboarded && (
						<nav
							className={cn(
								"flex justify-between px-4 gap-2 border-b sm:justify-start sm:gap-6 sm:px-8",
								!editing && "sm:hidden",
							)}
						>
							{(editing ? settings : views).map((v) => (
								<Link
									key={v.to}
									to={v.to}
									params={params}
									className={cn(
										"text-[13px] py-3 border-b-2 text-muted-foreground hover:text-foreground",
										path?.replace(/\/$/, "") === v.to
											? "text-foreground border-brand font-medium"
											: "border-transparent",
									)}
								>
									{v.label()}
								</Link>
							))}
						</nav>
					)}
					<div className="@container/main w-full max-w-[1440px] mx-auto px-4 py-6 md:px-8 md:py-8 xl:px-10">
						<Outlet key={brand?.id} />
					</div>
				</SidebarInset>
			</SidebarProvider>
		</MotionConfig>
	);
}
