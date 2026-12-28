import { IconDeviceDesktop, IconMoon, IconSun } from "@tabler/icons-react";
import { Button } from "@workspace/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { setTheme, THEMES, type Theme, useTheme } from "@/lib/theme";
import { m } from "@/paraglide/messages";

const OPTIONS: Record<Theme, { label: () => string; icon: typeof IconSun }> = {
	light: { label: m.light, icon: IconSun },
	dark: { label: m.dark, icon: IconMoon },
	system: { label: m.system, icon: IconDeviceDesktop },
};

export function ThemeToggle() {
	const theme = useTheme();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				render={
					<Button variant="ghost" size="icon" className="size-7 text-muted-foreground" aria-label={m.theme()}>
						<IconSun className="dark:hidden" />
						<IconMoon className="hidden dark:block" />
					</Button>
				}
			/>
			<DropdownMenuContent side="top" align="end" className="w-36">
				<DropdownMenuRadioGroup value={theme} onValueChange={(next) => setTheme(next as Theme)}>
					{THEMES.map((value) => {
						const { label, icon: Icon } = OPTIONS[value];
						return (
							<DropdownMenuRadioItem key={value} value={value} className="cursor-pointer">
								<Icon />
								{label()}
							</DropdownMenuRadioItem>
						);
					})}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
