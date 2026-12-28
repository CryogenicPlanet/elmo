import type { Meta, StoryObj } from "@storybook/react";
import { TooltipProvider } from "@workspace/ui/components/tooltip";
import type { ComponentType } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Route } from "@/routes/_authed/app/org/$org/brand/$brand/settings/competitors";
import { updateCompetitors } from "./_mocks/server-brands";
import { setMockBrand, setMockCompetitors } from "./_mocks/use-brands";

const Page = (Route as unknown as { options: { component: ComponentType } }).options.component;
const tool = { name: "Example CLI", domains: [], aliases: ["example/tool"] };
const other = { name: "Acme", domains: ["acme.example"], aliases: [] };
const meta = {
	title: "Pages/Competitors",
	component: Page,
	decorators: [
		(Story) => {
			setMockBrand({ id: "mock-brand-id", name: "Sample" });
			setMockCompetitors([other, tool]);
			updateCompetitors.mockClear();
			return (
				<TooltipProvider>
					<Story />
				</TooltipProvider>
			);
		},
	],
} satisfies Meta<typeof Page>;
export default meta;
export const KeepDomainlessCompetitor: StoryObj<typeof meta> = {
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(await canvas.findByText(tool.name)).toBeVisible();
		await expect(canvas.queryByText("Unsaved changes")).toBeNull();
		await userEvent.click(canvas.getAllByRole("button", { name: "Edit" })[0]);
		await userEvent.type(canvas.getByDisplayValue(other.name), " Pro");
		await userEvent.click(canvas.getByRole("button", { name: "Save Changes" }));
		await waitFor(() =>
			expect(updateCompetitors).toHaveBeenCalledWith({
				data: { brandId: "mock-brand-id", competitors: [{ ...other, name: "Acme Pro" }, tool] },
			}),
		);
	},
};
