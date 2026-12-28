import { IconAlertTriangle } from "@tabler/icons-react";
import { Alert, AlertTitle } from "@workspace/ui/components/alert";
import type { ReactNode } from "react";
import { useDeploymentFeatures } from "@/hooks/use-deployment-features";

export function DemoModeAlert({ children }: { children: ReactNode }) {
	const readOnly = useDeploymentFeatures()?.readOnly ?? false;
	if (!readOnly) return null;

	return (
		<Alert className="border-warning/30 bg-warning/10 text-warning">
			<IconAlertTriangle />
			<AlertTitle>{children}</AlertTitle>
		</Alert>
	);
}
