import { createFileRoute, Link } from "@tanstack/react-router";
import { cn } from "@workspace/ui/lib/utils";
import { OrganizationRowIcon } from "@/components/organization-row-icon";
import { useOrganization } from "@/hooks/use-organizations";
import { organizationTree } from "@/lib/organizations/tree";
import { pageHead } from "@/lib/route-head";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_authed/app/org/$org/settings/brands")({
	staticData: { crumb: m.brands },
	head: pageHead({ description: m.the_brands_this_organization }),
	component: OrganizationBrandsPage,
});

function OrganizationBrandsPage() {
	const organization = useOrganization();
	const { children } = organizationTree(organization);

	return (
		<div className="max-w-2xl space-y-4">
			<h1 className="text-xl font-semibold tracking-tight">{m.brands()}</h1>

			{organization.brands.length === 0 && <p className="text-sm text-muted-foreground">{m.no_brands_yet()}</p>}

			{children.length > 0 && (
				<div className="divide-y border bg-card">
					{children.map((row) => (
						<Link
							key={row.key}
							{...row.link}
							className={cn(
								"flex h-11 items-center gap-3 px-4 text-sm hover:bg-muted/50",
								row.kind === "brand" ? "font-medium" : "text-muted-foreground hover:text-foreground",
							)}
						>
							<OrganizationRowIcon row={row} size="md" />
							{row.label}
						</Link>
					))}
				</div>
			)}

			{organization.brandCreation.kind === "denied" && (
				<p className="text-sm text-muted-foreground">{organization.brandCreation.message}</p>
			)}
		</div>
	);
}
