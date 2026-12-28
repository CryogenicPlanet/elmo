import { IconReport, IconTable, IconTimeline, IconTool, IconUsers } from "@tabler/icons-react";
import type { NavItem } from "@/components/nav-main";

export function adminNavItems({
	isAdmin,
	hasReportAccess,
	reportsEnabled,
	accounts,
}: {
	isAdmin: boolean;
	hasReportAccess: boolean;
	reportsEnabled: boolean;
	accounts: boolean;
}): NavItem[] {
	const reports: NavItem = { title: "Reports", link: { to: "/reports" }, icon: IconReport };

	if (!isAdmin) return hasReportAccess && reportsEnabled ? [reports] : [];

	return [
		{ title: "Brands", link: { to: "/admin" }, icon: IconTable },
		...(reportsEnabled ? [reports] : []),
		...(accounts ? [{ title: "Users", link: { to: "/admin/users" } as const, icon: IconUsers }] : []),
		{ title: "Workflows", link: { to: "/admin/workflows" }, icon: IconTimeline },
		{ title: "Tools", link: { to: "/admin/tools" }, icon: IconTool },
	];
}
