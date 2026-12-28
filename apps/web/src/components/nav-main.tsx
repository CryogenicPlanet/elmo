import { type Icon, IconArrowLeft } from "@tabler/icons-react";
import { Link, type LinkProps, useLocation, useRouter } from "@tanstack/react-router";
import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@workspace/ui/components/sidebar";
import { activeNavHref } from "@/lib/nav-active";
import { m } from "@/paraglide/messages";

export interface NavItem {
	title: string;
	link: LinkProps;
	icon?: Icon;
	exact?: boolean;
}

export interface NavGroup {
	label: string;
	items: NavItem[];
}

export function NavMain({ groups, showBack }: { groups: NavGroup[]; showBack: boolean }) {
	const router = useRouter();
	const { setOpenMobile } = useSidebar();
	const { pathname } = useLocation();

	const resolved = groups.map((group) => ({
		label: group.label,
		items: group.items.map((item) => ({ item, href: router.buildLocation(item.link).pathname })),
	}));

	const activeHref = activeNavHref(
		resolved.flatMap((group) => group.items.map(({ item, href }) => ({ href, exact: item.exact }))),
		pathname,
	);

	return (
		<>
			{showBack && (
				<SidebarGroup className="border-b border-sidebar-border">
					<SidebarMenu>
						<SidebarMenuItem>
							<SidebarMenuButton render={<Link to="/app" onClick={() => setOpenMobile(false)} />}>
								<IconArrowLeft />
								<span>{m.view_all_brands()}</span>
							</SidebarMenuButton>
						</SidebarMenuItem>
					</SidebarMenu>
				</SidebarGroup>
			)}
			{resolved.map((group) => (
				<SidebarGroup key={group.label} className="border-b border-sidebar-border last:border-b-0">
					<SidebarGroupLabel>{group.label}</SidebarGroupLabel>
					<SidebarMenu>
						{group.items.map(({ item, href }) => (
							<SidebarMenuItem key={href}>
								<SidebarMenuButton
									render={<Link {...item.link} onClick={() => setOpenMobile(false)} />}
									tooltip={item.title}
									isActive={href === activeHref}
								>
									{item.icon && <item.icon />}
									<span>{item.title}</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						))}
					</SidebarMenu>
				</SidebarGroup>
			))}
		</>
	);
}
