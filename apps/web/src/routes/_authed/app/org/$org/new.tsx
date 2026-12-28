import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { Button, buttonVariants } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { type ReactNode, useState } from "react";
import FullPageCard from "@/components/full-page-card";
import { PlatformSelectionStep } from "@/components/platform-selection-step";
import { WriteErrorMessage } from "@/components/write-error-message";
import { useDeploymentMode } from "@/hooks/use-deployment-features";
import { useOrganizationsChanged } from "@/hooks/use-organizations";
import { useOrganizationParams } from "@/hooks/use-route-params";
import { validateWebsiteUrl } from "@/lib/brand-website";
import { trackEvent } from "@/lib/posthog";
import { pageHead } from "@/lib/route-head";
import { useWriteErrorMessage } from "@/lib/write-errors";
import { m } from "@/paraglide/messages";
import { createBrandInOrgFn } from "@/server/brands";
import { getOnboardingPlatformStateFn, type OnboardingPlatformState } from "@/server/platform-picks";

export const Route = createFileRoute("/_authed/app/org/$org/new")({
	staticData: { crumb: m.new_brand, shell: "home" },
	loader: ({ context }) => {
		const { brandCreation, name, id } = context.organization;
		if (brandCreation.kind === "not-offered") {
			throw redirect({ to: "/app/org/$org", params: { org: context.organization.slug } });
		}
		return {
			organizationId: id,
			organizationName: name,
			blocked: brandCreation.kind === "denied" ? brandCreation : null,
		};
	},
	head: pageHead({ localTitle: m.new_project, description: m.start_tracking_new_brand }),
	component: NewBrandPage,
});

function ProjectForm({
	title,
	subtitle,
	children,
	showBackButton,
}: {
	title: string;
	subtitle: string;
	children: ReactNode;
	showBackButton?: boolean;
}) {
	if (useDeploymentMode() !== "local")
		return (
			<FullPageCard title={title} subtitle={subtitle} showBackButton={showBackButton}>
				{children}
			</FullPageCard>
		);
	return (
		<div className="max-w-xl space-y-6">
			<div>
				<h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
				<p className="text-muted-foreground text-sm mt-1">{subtitle}</p>
			</div>
			{children}
		</div>
	);
}

function createLabel(local: boolean, loading: boolean) {
	if (loading) return m.creating();
	return local ? m.create_project() : m.create_brand();
}

function NewBrandPage() {
	const local = useDeploymentMode() === "local";
	const { organizationId, organizationName, blocked } = Route.useLoaderData();
	const organizationParams = useOrganizationParams();
	const [step, setStep] = useState<"details" | "platforms">("details");
	const [details, setDetails] = useState({ brandName: "", website: "" });
	const [platformState, setPlatformState] = useState<NonNullable<OnboardingPlatformState> | null>(null);
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState("");
	const organizationsChanged = useOrganizationsChanged();
	const navigate = useNavigate();
	const writeError = useWriteErrorMessage();

	const createBrand = async (brandName: string, website: string, enabledModels: string[] | null) => {
		setIsLoading(true);
		setError("");

		try {
			const { brandSlug } = await createBrandInOrgFn({
				data: {
					brandName,
					website,
					organizationId,
					...(enabledModels && enabledModels.length > 0 && { enabledModels }),
				},
			});
			trackEvent("brand_created", { has_website: Boolean(website) });

			await organizationsChanged(() =>
				navigate({ to: "/app/org/$org/brand/$brand", params: { ...organizationParams, brand: brandSlug } }),
			);
		} catch (err) {
			setError(writeError(err, m.could_not_create_brand()));
		} finally {
			setIsLoading(false);
		}
	};

	const handleDetailsSubmit = async (formData: FormData) => {
		const brandName = (formData.get("brandName") as string)?.trim() ?? "";
		const website = (formData.get("website") as string)?.trim() ?? "";
		setError("");

		const validation = validateWebsiteUrl(website);
		if (!validation.isValid) {
			setError(validation.error);
			return;
		}

		setIsLoading(true);
		try {
			const state = await getOnboardingPlatformStateFn({ data: { organizationId } });
			if (!state) {
				await createBrand(brandName, website, null);
				return;
			}
			setDetails({ brandName, website });
			setPlatformState(state);
			setSelected(new Set(state.defaultSelected));
			setStep("platforms");
		} catch (err) {
			setError(err instanceof Error ? err.message : m.could_not_read_this());
		} finally {
			setIsLoading(false);
		}
	};

	if (blocked) {
		return (
			<FullPageCard
				title={blocked.code === "no-active-plan" ? m.this_organization_has_no_plan() : m.youve_used_every_brand()}
				subtitle={blocked.message}
				showBackButton
			>
				<Link
					to="/app/org/$org/settings/billing"
					params={organizationParams}
					className={buttonVariants({ className: "w-full" })}
				>
					{m.go_to_billing()}
				</Link>
			</FullPageCard>
		);
	}

	if (step === "platforms" && platformState) {
		return (
			<ProjectForm
				title={m.create_brand_name({ brandName: details.brandName })}
				subtitle={m.choose_which_ai_platforms()}
			>
				<PlatformSelectionStep
					state={platformState}
					selected={selected}
					onSelectedChange={setSelected}
					disabled={isLoading}
					error={error}
					onBack={() => setStep("details")}
					onSubmit={() => createBrand(details.brandName, details.website, [...selected])}
					submitLabel={createLabel(local, isLoading)}
				/>
			</ProjectForm>
		);
	}

	return (
		<ProjectForm
			title={local ? m.new_project() : m.create_new_brand()}
			subtitle={local ? m.new_project_note() : m.start_tracking_brand_in({ organizationName })}
			showBackButton
		>
			<form action={handleDetailsSubmit} className="space-y-4">
				<div className="space-y-2">
					<Label htmlFor="brandName">{local ? m.project_name() : m.brand_name()}</Label>
					<Input
						id="brandName"
						name="brandName"
						type="text"
						placeholder={m.acme()}
						required
						disabled={isLoading}
						defaultValue={details.brandName}
					/>
				</div>

				<div className="space-y-2">
					<Label htmlFor="website">{m.website()}</Label>
					<Input
						id="website"
						name="website"
						type="text"
						placeholder={"example.com"}
						required
						disabled={isLoading}
						defaultValue={details.website}
					/>
				</div>

				{error && (
					<p className="text-sm text-destructive">
						<WriteErrorMessage message={error} />
					</p>
				)}

				<Button type="submit" className={local ? "px-5" : "w-full"} disabled={isLoading}>
					{isLoading ? m.creating() : m.continue_action()}
				</Button>
			</form>
		</ProjectForm>
	);
}
