import { getConsentRegion } from "@/lib/consent-region";
import { getClientConfig, getEnvValidationStateFn } from "@/server/config";

/** Kept for the life of the page, seeded from the server render, so no navigation pays for it. */
export const rootConfigQuery = {
	queryKey: ["root-config"] as const,
	queryFn: async () => {
		const [clientConfig, envValidation, consentRegion] = await Promise.all([
			getClientConfig(),
			getEnvValidationStateFn(),
			getConsentRegion(),
		]);
		return { clientConfig, envValidation, consentRegion };
	},
	staleTime: Number.POSITIVE_INFINITY,
};
