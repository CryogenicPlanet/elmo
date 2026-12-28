import { getDeployment } from "@workspace/deployment";
import { ensureLocalUser } from "@workspace/lib/db/provisioning";
import { auth } from "./server";

type Session = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

async function localSession(): Promise<Session> {
	const user = await ensureLocalUser();
	return {
		user: { ...user, role: "admin", hasReportGeneratorAccess: true },
		session: {
			id: "local",
			token: "local",
			userId: user.id,
			createdAt: user.createdAt,
			updatedAt: user.updatedAt,
			expiresAt: new Date(8.64e15),
		},
	};
}

/** Who a request acts as. Without accounts that is always the instance's one local user. */
export async function currentSession(headers: Headers): Promise<Session | null> {
	if (!getDeployment().features.accounts) return localSession();
	return auth.api.getSession({ headers });
}
