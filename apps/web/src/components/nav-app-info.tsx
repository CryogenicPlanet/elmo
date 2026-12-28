import { IconBrandGithub, IconScale, IconWorld } from "@tabler/icons-react";
import { useRouteContext } from "@tanstack/react-router";
import { isElmoHosted, LEGAL_DOCUMENTS, legalUrl, showsLegalLinks } from "@workspace/config/legal";
import type { ClientConfig, DeploymentMode } from "@workspace/config/types";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { openCookiePreferences } from "@workspace/ui/lib/cookie-consent";
import { ThemeToggle } from "@/components/theme-toggle";
import { m } from "@/paraglide/messages";

const LINK =
	"inline-flex size-7 items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground";

export function NavAppInfo() {
	const context = useRouteContext({ strict: false }) as { clientConfig?: ClientConfig };
	const mode = context.clientConfig?.mode;

	return (
		<div className="ml-auto flex items-center gap-0.5">
			{/* A whitelabel deployment is somebody else's product, so it has no Elmo links. */}
			{mode !== "whitelabel" && <ElmoLinks mode={mode} />}
			<ThemeToggle />
		</div>
	);
}

function ElmoLinks({ mode }: { mode: DeploymentMode | undefined }) {
	return (
		<>
			<a
				href={`https://github.com/elmohq/elmo/releases/tag/v${__APP_VERSION__}`}
				target="_blank"
				rel="noreferrer"
				className="mr-1 font-mono text-[11px] text-muted-foreground hover:text-foreground"
			>
				v{__APP_VERSION__}
			</a>
			<Tooltip>
				<TooltipTrigger render={<a href="https://www.elmohq.com/" target="_blank" className={LINK} rel="noopener" />}>
					<IconWorld className="size-4" />
				</TooltipTrigger>
				<TooltipContent>elmohq.com</TooltipContent>
			</Tooltip>
			{showsLegalLinks(mode) && (
				<DropdownMenu>
					<DropdownMenuTrigger className={LINK} aria-label={m.legal()} title={m.legal()}>
						<IconScale className="size-4" />
					</DropdownMenuTrigger>
					<DropdownMenuContent align="start" side="top" className="w-48">
						{LEGAL_DOCUMENTS.map((document) => (
							<DropdownMenuItem
								key={document.slug}
								render={<a href={legalUrl(document.slug)} target="_blank" rel="noreferrer" />}
							>
								{document.title}
							</DropdownMenuItem>
						))}
						{/* Only Elmo-hosted deployments gate anything on consent, so only they have a choice to revisit. */}
						{isElmoHosted(mode) && (
							<>
								<DropdownMenuSeparator />
								<DropdownMenuItem onClick={openCookiePreferences}>{m.cookie_preferences()}</DropdownMenuItem>
							</>
						)}
					</DropdownMenuContent>
				</DropdownMenu>
			)}
			<Tooltip>
				<TooltipTrigger
					render={<a href="https://github.com/elmohq/elmo" target="_blank" rel="noreferrer" className={LINK} />}
				>
					<IconBrandGithub className="size-4" />
				</TooltipTrigger>
				<TooltipContent>{m.view_on_github()}</TooltipContent>
			</Tooltip>
		</>
	);
}
