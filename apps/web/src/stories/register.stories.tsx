/**
 * Cloud is the only mode with a sign-up page.
 */
import type { Meta } from "@storybook/react";
import type { ReactNode } from "react";
import { RegisterForm } from "@/routes/auth/register";

function Shell({ children }: { children: ReactNode }) {
	return <div className="bg-background text-foreground antialiased min-h-svh">{children}</div>;
}

export default {
	title: "Auth / Sign up",
	parameters: { layout: "fullscreen" },
	decorators: [(Story) => <Shell>{<Story />}</Shell>],
} satisfies Meta;

/** Cloud self-serve signup: Google, the price line, and the full pitch. */
export const Cloud = () => <RegisterForm />;
