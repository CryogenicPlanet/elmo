import { Link } from "@tanstack/react-router";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@workspace/ui/components/breadcrumb";
import { Separator } from "@workspace/ui/components/separator";
import { SidebarTrigger } from "@workspace/ui/components/sidebar";
import { cn } from "@workspace/ui/lib/utils";
import { Fragment } from "react";
import { DemoSignupCta } from "@/components/demo-signup-cta";
import { SupportChatButton } from "@/components/support-chat-button";
import { type Crumb, useBreadcrumbs } from "@/lib/breadcrumbs";

// `transition-none` overrides the link's own `transition-colors`: the rail and
// the menu take their hover at once, and a crumb easing into one reads as lag.
const CRUMB = "block rounded-md px-2 py-1 leading-tight transition-none";

function CrumbLabel({ crumb }: { crumb: Crumb }) {
	if (!crumb.kind) return <>{crumb.label}</>;

	return (
		<>
			<span className="sr-only">{crumb.kind}</span> {crumb.label}
		</>
	);
}

export function SiteHeader() {
	const crumbs = useBreadcrumbs();

	return (
		<header className="sticky top-0 z-20 flex h-14 shrink-0 items-center border-b bg-background">
			<div className="flex w-full items-center gap-1 px-4 md:px-6">
				<SidebarTrigger className="-ml-1 cursor-pointer" />
				<Separator
					orientation="vertical"
					className="mx-2 data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center"
				/>
				<Breadcrumb className="-ml-2">
					<BreadcrumbList className="gap-0.5 sm:gap-1">
						{crumbs.map((crumb, index) => {
							const isLast = index === crumbs.length - 1;
							return (
								<Fragment key={crumb.href}>
									{index > 0 && <BreadcrumbSeparator className="hidden md:block" />}
									<BreadcrumbItem className={isLast ? undefined : "hidden md:block"}>
										{isLast ? (
											<BreadcrumbPage className={CRUMB}>
												<CrumbLabel crumb={crumb} />
											</BreadcrumbPage>
										) : (
											<BreadcrumbLink
												className={cn(CRUMB, "hover:bg-accent hover:text-accent-foreground")}
												render={<Link to={crumb.href} />}
											>
												<CrumbLabel crumb={crumb} />
											</BreadcrumbLink>
										)}
									</BreadcrumbItem>
								</Fragment>
							);
						})}
					</BreadcrumbList>
				</Breadcrumb>
				<div className="ml-auto flex items-center gap-2">
					<DemoSignupCta />
					<SupportChatButton />
				</div>
			</div>
		</header>
	);
}
