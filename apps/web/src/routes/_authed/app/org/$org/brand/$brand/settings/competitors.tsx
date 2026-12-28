import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { type CompetitorEntry, CompetitorsEditor } from "@/components/competitors-editor";
import { UnsavedChangesBar } from "@/components/unsaved-changes-bar";
import { useBrandId } from "@/hooks/use-brand-id";
import { useBrand, useCompetitors } from "@/hooks/use-brands";
import { citationKeys } from "@/hooks/use-citations";
import { dashboardKeys } from "@/hooks/use-dashboard-summary";
import { saveableCompetitors } from "@/lib/competitor-input";
import { pageHead } from "@/lib/route-head";
import { useWriteErrorMessage } from "@/lib/write-errors";
import { m } from "@/paraglide/messages";
import { updateCompetitors } from "@/server/brands";

export const Route = createFileRoute("/_authed/app/org/$org/brand/$brand/settings/competitors")({
	staticData: { crumb: m.competitors },
	head: pageHead({ description: m.manage_your_tracked_competitors }),
	component: CompetitorsSettingsPage,
});

function CompetitorsSettingsPage() {
	const brandId = useBrandId();
	const { data: brand, isLoading } = useBrand(brandId);
	const {
		data: existingCompetitors,
		isLoading: competitorsLoading,
		error: loadError,
		refetch: refetchCompetitors,
	} = useCompetitors(brandId);
	const queryClient = useQueryClient();
	const writeError = useWriteErrorMessage();

	const [isSaving, setIsSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [competitors, setCompetitors] = useState<CompetitorEntry[]>([]);

	const [seededFrom, setSeededFrom] = useState<unknown>(null);
	if (!loadError && !competitorsLoading && existingCompetitors !== seededFrom) {
		setSeededFrom(existingCompetitors);
		setCompetitors(
			existingCompetitors.map((c) => ({
				_key: uuidv4(),
				name: c.name,
				domains: c.domains ?? [],
				aliases: c.aliases || [],
				expanded: false,
			})),
		);
	}

	const pending = saveableCompetitors(competitors);
	const isDirty = JSON.stringify(pending) !== JSON.stringify(saveableCompetitors(existingCompetitors));

	if (isLoading || competitorsLoading) {
		return (
			<div className="space-y-6">
				<h1 className="text-xl font-semibold tracking-tight">{m.competitors()}</h1>
				<p className="text-muted-foreground text-sm">{m.loading()}</p>
			</div>
		);
	}

	if (loadError) return <p role="alert">{m.failed_to_load_competitors()}</p>;
	if (!brand) {
		return (
			<div className="space-y-6">
				<h1 className="text-xl font-semibold tracking-tight">{m.competitors()}</h1>
				<p className="text-destructive">{m.brand_not_found()}</p>
			</div>
		);
	}

	const save = async () => {
		setIsSaving(true);
		setError(null);
		try {
			await updateCompetitors({ data: { brandId: brand.id, competitors: pending } });

			queryClient.invalidateQueries({ queryKey: ["monitor"] });
			queryClient.invalidateQueries({ queryKey: citationKeys.all });
			queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
			await refetchCompetitors();
		} catch (err) {
			setError(writeError(err, m.failed_to_save_competitors()));
		} finally {
			setIsSaving(false);
		}
	};

	return (
		<div className="max-w-2xl space-y-6">
			<div>
				<h1 className="text-xl font-semibold tracking-tight">{m.competitors()}</h1>
				<p className="text-muted-foreground text-sm">{m.competitor_delay()}</p>
			</div>

			<CompetitorsEditor competitors={competitors} onChange={setCompetitors} disabled={isSaving} />

			<UnsavedChangesBar
				isDirty={isDirty}
				isSaving={isSaving}
				error={error}
				onSave={save}
				onDiscard={() => {
					setSeededFrom(null);
					setError(null);
				}}
			/>
		</div>
	);
}
