import {
	IconBriefcase,
	IconCheck,
	IconExternalLink,
	IconKey,
	IconLogout,
	IconPlus,
	IconRefresh,
	IconSelector,
	IconSettings,
	IconShield,
	IconStatusChange,
	IconUser,
} from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { authClient } from "@workspace/lib/auth/client";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@workspace/ui/components/sidebar";
import type { ReactNode } from "react";
import type { NavItem } from "@/components/nav-main";
import { OrganizationRowIcon } from "@/components/organization-row-icon";
import { SiteIcon } from "@/components/site-icon";
import { useAuth } from "@/hooks/use-auth";
import { useBrandId } from "@/hooks/use-brand-id";
import { useBranding, useDeploymentFeatures, useDeploymentMode } from "@/hooks/use-deployment-features";
import { useOrganizations } from "@/hooks/use-organizations";
import { resetCrispSession } from "@/lib/crisp";
import { organizationTree } from "@/lib/organizations/tree";
import type { OrganizationSummary } from "@/lib/organizations/types";
import { resetPostHog } from "@/lib/posthog";
import type { ShellScope } from "@/lib/shell-scope";
import { m } from "@/paraglide/messages";

const INLINE_ORGANIZATION_LIMIT = 3;

function TriggerMark({ children }: { children: ReactNode }) {
	return (
		<span className="flex size-7 shrink-0 items-center justify-center border bg-card text-muted-foreground [&_svg]:size-4">
			{children}
		</span>
	);
}

/** What the sidebar is showing, which is what the switcher changes. */
function CurrentSubject({ section, organization, brand }: ShellScope) {
	const { user } = useAuth();
	const subject = {
		home: { icon: <IconStatusChange />, title: m.all_projects(), detail: null },
		brand: { icon: <SiteIcon domain={brand?.website} />, title: brand?.name, detail: organization?.name },
		organization: { icon: <IconBriefcase />, title: organization?.name, detail: m.organization() },
		admin: { icon: <IconShield />, title: m.admin(), detail: null },
		account: { icon: <IconUser />, title: user?.name, detail: null },
	}[section];

	return (
		<>
			<TriggerMark>{subject.icon}</TriggerMark>
			<span className="grid flex-1 leading-tight">
				<span className="truncate font-medium">{subject.title}</span>
				{subject.detail && <span className="truncate text-xs text-muted-foreground">{subject.detail}</span>}
			</span>
			<IconSelector className="ml-auto text-muted-foreground" />
		</>
	);
}

/** Where to go next: every brand and organization, the admin pages, and, where there are accounts, the visitor's own. */
export function BrandSwitcher({ scope, adminItems }: { scope: ShellScope; adminItems: NavItem[] }) {
	const { user } = useAuth();
	const { setOpenMobile } = useSidebar();
	const branding = useBranding();
	const features = useDeploymentFeatures();
	const showOrganizations = scope.section !== "account";
	const account = features?.accounts ? user : null;

	const parentDashboard =
		branding?.parentUrl && branding?.parentName ? { url: branding.parentUrl, name: branding.parentName } : null;
	const close = () => setOpenMobile(false);
	const signedInLabel = showOrganizations ? m.account_and_organizations() : m.account();

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<SidebarMenuButton
								aria-label={account ? signedInLabel : m.switch_brand()}
								className="h-14 gap-2.5 px-4 data-popup-open:bg-sidebar-accent"
							/>
						}
					>
						<CurrentSubject {...scope} />
					</DropdownMenuTrigger>
					<DropdownMenuContent className="w-(--anchor-width) min-w-56" side="bottom" align="start" sideOffset={0}>
						{/* Base UI wires the label to its group, so it has to sit inside one. */}
						{account && (
							<DropdownMenuGroup>
								<DropdownMenuLabel className="truncate font-normal text-muted-foreground">
									{account.email}
								</DropdownMenuLabel>
							</DropdownMenuGroup>
						)}

						{showOrganizations && (
							<>
								<OrganizationSwitcher onNavigate={close} />
								{features?.canCreateOrganizations && (
									<>
										<DropdownMenuSeparator />
										<DropdownMenuItem render={<Link to="/app/new" onClick={close} />} className="cursor-pointer">
											<IconPlus />
											{m.new_organization()}
										</DropdownMenuItem>
									</>
								)}
							</>
						)}

						{adminItems.length > 0 && (
							<>
								<DropdownMenuSeparator />
								<DropdownMenuGroup>
									<DropdownMenuLabel className="text-muted-foreground text-xs">{m.admin()}</DropdownMenuLabel>
									{adminItems.map((item) => (
										<DropdownMenuItem
											key={item.title}
											render={<Link {...item.link} onClick={close} />}
											className="cursor-pointer"
										>
											{item.icon && <item.icon />}
											{item.title}
										</DropdownMenuItem>
									))}
								</DropdownMenuGroup>
							</>
						)}

						{parentDashboard && (
							<>
								<DropdownMenuSeparator />
								<DropdownMenuGroup>
									<DropdownMenuItem
										render={<a href={parentDashboard.url} target="_blank" rel="noreferrer" />}
										className="cursor-pointer"
									>
										<IconExternalLink />
										{m.name_dashboard({ name: parentDashboard.name })}
									</DropdownMenuItem>
								</DropdownMenuGroup>
							</>
						)}
						{account && <AccountActions onNavigate={close} />}
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}

function AccountActions({ onNavigate }: { onNavigate: () => void }) {
	const mode = useDeploymentMode();
	const canLogOut = mode === "cloud" || mode === "whitelabel";
	const canChangePassword = mode === "cloud";

	return (
		<>
			{(canChangePassword || canLogOut) && <DropdownMenuSeparator />}
			{canChangePassword && (
				<DropdownMenuItem render={<Link to="/change-password" onClick={onNavigate} />} className="cursor-pointer">
					<IconKey />
					{m.change_password()}
				</DropdownMenuItem>
			)}
			{canLogOut && (
				<DropdownMenuItem
					className="cursor-pointer"
					onClick={() => {
						authClient.signOut({
							fetchOptions: {
								onSuccess: () => {
									resetPostHog();
									resetCrispSession();
									window.location.href = "/auth/logout";
								},
							},
						});
					}}
				>
					<IconLogout />
					{m.log_out()}
				</DropdownMenuItem>
			)}
		</>
	);
}

function OrganizationSwitcher({ onNavigate }: { onNavigate: () => void }) {
	const { data: organizations, isLoading, isFetching, error, refetch } = useOrganizations();
	const currentBrandId = useBrandId({ shouldThrow: false });

	if (organizations.length > INLINE_ORGANIZATION_LIMIT) {
		return (
			<>
				<DropdownMenuSeparator />
				<DropdownMenuItem render={<Link to="/app" onClick={onNavigate} />} className="cursor-pointer">
					<IconStatusChange />
					{m.switch_brand()}
				</DropdownMenuItem>
			</>
		);
	}

	return (
		<>
			{organizations.map((organization) => (
				<OrganizationSection
					key={organization.id}
					organization={organization}
					currentBrandId={currentBrandId}
					onNavigate={onNavigate}
				/>
			))}

			{(isLoading || error) && <DropdownMenuSeparator />}
			{isLoading && (
				<DropdownMenuItem disabled>
					<span className="text-muted-foreground">{m.loading_organizations()}</span>
				</DropdownMenuItem>
			)}
			{error && (
				<DropdownMenuItem
					className="cursor-pointer"
					closeOnClick={false}
					onClick={() => {
						refetch();
					}}
				>
					<IconRefresh className={isFetching ? "animate-spin" : undefined} />
					{isFetching ? m.retrying() : m.couldnt_load_your_organizations()}
				</DropdownMenuItem>
			)}
		</>
	);
}

function OrganizationSection({
	organization,
	currentBrandId,
	onNavigate,
}: {
	organization: OrganizationSummary;
	currentBrandId: string | undefined;
	onNavigate: () => void;
}) {
	const { heading, children } = organizationTree(organization);

	return (
		<DropdownMenuGroup aria-label={organization.name}>
			<DropdownMenuSeparator className="first:hidden" />
			<DropdownMenuItem
				render={<Link {...heading.link} onClick={onNavigate} />}
				aria-label={heading.ariaLabel}
				className="cursor-pointer font-medium"
			>
				<IconBriefcase className="size-4 shrink-0 text-muted-foreground" />
				<span className="truncate">{heading.label}</span>
				<span className="ml-auto flex w-7 shrink-0 justify-center">
					<IconSettings className="size-4 text-muted-foreground" />
				</span>
			</DropdownMenuItem>

			{children.length > 0 && (
				<div className="ml-4 border-l pl-1">
					{children.map((row) => (
						<DropdownMenuItem
							key={row.key}
							render={<Link {...row.link} onClick={onNavigate} />}
							className={row.kind === "brand" ? "cursor-pointer" : "cursor-pointer text-muted-foreground"}
						>
							<OrganizationRowIcon row={row} size="xs" />
							<span className="truncate">{row.label}</span>
							{row.kind === "brand" && row.id === currentBrandId && (
								<span className="ml-auto flex w-7 shrink-0 justify-center">
									<IconCheck className="size-3.5" />
								</span>
							)}
						</DropdownMenuItem>
					))}
				</div>
			)}
		</DropdownMenuGroup>
	);
}
