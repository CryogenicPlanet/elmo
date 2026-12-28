import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "@workspace/ui/components/sidebar";
import { BrandSwitcher } from "@/components/brand-switcher";
import { CommandPalette } from "@/components/command-palette";
import { DemoModePill } from "@/components/demo-mode-pill";
import { Logo } from "@/components/logo";
import { NavAppInfo } from "@/components/nav-app-info";
import { type NavGroup, NavMain } from "@/components/nav-main";
import { useDeploymentFeatures } from "@/hooks/use-deployment-features";
import { useLooseRouteContext, useViewer } from "@/hooks/use-route-context";
import { adminNavItems } from "@/lib/admin-nav";
import { brandNavGroups, organizationNavGroups } from "@/lib/shell-nav";
import type { ShellScope } from "@/lib/shell-scope";
import { m } from "@/paraglide/messages";

export function AppSidebar(scope: ShellScope) {
	const { section, organization, brand } = scope;
	const { isAdmin, hasReportAccess } = useViewer();
	const features = useDeploymentFeatures();
	const mode = useLooseRouteContext().clientConfig?.mode;
	// Reports are disabled entirely in cloud; hide the nav entry there.
	const reportsEnabled = features?.reportGeneration ?? true;

	// A gate page offers no destinations: every link would either 404 or bounce
	// the user straight back to the gate.
	const adminItems =
		section === "account"
			? []
			: adminNavItems({ isAdmin, hasReportAccess, reportsEnabled, accounts: features?.accounts ?? true });

	const groups: NavGroup[] = [
		...(section === "brand" && organization && brand ? brandNavGroups(organization, brand) : []),
		...(section === "organization" && organization ? organizationNavGroups(organization, features, mode) : []),
		...(section === "admin" && adminItems.length > 0 ? [{ label: m.admin(), items: adminItems }] : []),
	];

	return (
		<Sidebar>
			<SidebarHeader className="gap-0 border-b border-sidebar-border p-0">
				{section === "account" && (
					<div className="flex h-14 items-center border-b border-sidebar-border px-4">
						<Logo />
					</div>
				)}
				<BrandSwitcher scope={scope} adminItems={section === "admin" ? [] : adminItems} />
			</SidebarHeader>
			<SidebarContent className="gap-0">
				{section !== "account" && <CommandPalette scope={scope} />}
				<NavMain groups={groups} showBack={section === "organization" || section === "admin"} />
			</SidebarContent>
			<SidebarFooter className="gap-0 border-t border-sidebar-border p-0">
				<div className="flex h-12 items-center gap-2 px-4">
					{section !== "account" && <Logo iconClassName="size-4" textClassName="text-lg" />}
					<DemoModePill />
					<NavAppInfo />
				</div>
			</SidebarFooter>
		</Sidebar>
	);
}
