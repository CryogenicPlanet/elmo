import { IconInfoCircle } from "@tabler/icons-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import type { ReactNode } from "react";

interface PageHeaderProps {
	title: string;
	subtitle: string;
	infoContent?: ReactNode;
	children?: ReactNode;
}

/** Title + subtitle block. No filter state, no data fetching — callers
 *  compose the filter section and content as children. */
export function PageHeader({ title, subtitle, infoContent, children }: PageHeaderProps) {
	return (
		<div className="space-y-0">
			<div className="mb-3">
				<h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
					{title}
					{infoContent && (
						<Tooltip>
							<TooltipTrigger render={<IconInfoCircle className="size-4 cursor-help text-muted-foreground" />} />
							<TooltipContent className="max-w-xs text-sm font-normal">{infoContent}</TooltipContent>
						</Tooltip>
					)}
				</h1>
				<p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
			</div>
			{children}
		</div>
	);
}

/** Wrapper for the filter bar + visibility bar sitting under the page title. */
export function FilterSection({ children }: { children: ReactNode }) {
	return <div className="pt-1 pb-4">{children}</div>;
}
