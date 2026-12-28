import { IconInfoCircle } from "@tabler/icons-react";
import { useRouteContext } from "@tanstack/react-router";
import type { ClientConfig } from "@workspace/config/types";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { m } from "@/paraglide/messages";

export function DemoModePill() {
	const context = useRouteContext({ strict: false }) as { clientConfig?: ClientConfig };
	const isReadOnly = context.clientConfig?.features.readOnly ?? false;

	if (!isReadOnly) return null;

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<span className="inline-flex items-center gap-1 border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[11px] font-medium text-warning" />
				}
			>
				<IconInfoCircle className="size-3" />
				{m.demo()}
			</TooltipTrigger>
			<TooltipContent>{m.this_is_read_only()}</TooltipContent>
		</Tooltip>
	);
}
