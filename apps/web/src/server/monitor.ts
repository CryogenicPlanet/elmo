import { createServerFn } from "@tanstack/react-start";
import { getDeployment } from "@workspace/deployment";
import { extractorFor, extractTextContent } from "@workspace/lib/text-extraction";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { queryPg } from "@/lib/analytics-sql";
import { listUserOrganizations, requireAuthSession, requireBrandSession } from "@/lib/auth/helpers";

export interface Question {
	id: string;
	project: string;
	value: string;
}

export interface Source {
	url: string;
	title: string | null;
	domain: string;
}

export interface Answer {
	id: string;
	question: string;
	model: string;
	at: string;
	named: boolean;
	rivals: string[];
	sources: Source[];
}

export const readMonitor = createServerFn({ method: "GET" })
	.validator(z.object({ project: z.string().optional(), history: z.boolean(), query: z.string().max(500).optional() }))
	.handler(async ({ data }) => {
		if (getDeployment().mode !== "local") throw new Error("Local only");
		const session = await requireAuthSession();
		const orgs = await listUserOrganizations(session.user.id);
		if (!orgs.length) return { questions: [], answers: [] };
		const scope = sql`b.organization_id IN (${sql.join(
			orgs.map((o) => sql`${o.id}`),
			sql`, `,
		)}) AND p.enabled
			${data.project ? sql`AND b.id = ${data.project}` : sql``}`;
		const questions = await queryPg<Question>(sql`
			SELECT p.id, p.brand_id AS project, p.value
			FROM prompts p JOIN brands b ON b.id = p.brand_id
			WHERE ${scope} ORDER BY p.value, p.id
		`);
		const history = data.history && Boolean(data.project);
		const search = data.query
			? sql`
			AND (strpos(lower(p.value), lower(${data.query})) > 0 OR EXISTS (
				SELECT 1 FROM run_extractions e
				WHERE e.run_id = r.id AND strpos(lower(e.text_content), lower(${data.query})) > 0
			))
		`
			: sql``;
		const sources = history
			? sql`
			COALESCE((
				SELECT json_agg(json_build_object('url', url, 'title', title, 'domain', domain) ORDER BY citation_index)
				FROM citations WHERE prompt_run_id = results.id
			), '[]')
		`
			: sql`'[]'::json`;
		const answers = await queryPg<Answer>(sql`
			WITH results AS (
				SELECT ${history ? sql`` : sql`DISTINCT ON (r.prompt_id, r.model)`}
					r.id, r.prompt_id AS question, r.model, r.created_at AS at,
					m.brand_mentioned AS named, m.competitors_mentioned AS rivals
				FROM prompt_runs r
				JOIN prompts p ON p.id = r.prompt_id AND p.brand_id = r.brand_id
				JOIN brands b ON b.id = p.brand_id
				JOIN run_mentions m ON m.run_id = r.id
				WHERE ${scope} AND r.created_at >= now() - interval '30 days' ${search}
				ORDER BY r.prompt_id, r.model, r.created_at DESC, r.id DESC
			)
			SELECT results.*, ${sources} AS sources
			FROM results ORDER BY at DESC, id DESC
		`);
		return { questions, answers };
	});

export const readAnswer = createServerFn({ method: "GET" })
	.validator(z.object({ project: z.string(), id: z.uuid() }))
	.handler(async ({ data }) => {
		if (getDeployment().mode !== "local") throw new Error("Local only");
		await requireBrandSession(data.project);
		const [row] = await queryPg<{
			text: string | null;
			version: string;
			queries: string[] | null;
			raw: unknown;
			provider: string | null;
			model: string;
		}>(sql`
			SELECT e.text_content AS text, r.version, r.raw_output AS raw, r.model, r.provider, r.web_queries AS queries
			FROM prompt_runs r LEFT JOIN run_extractions e ON e.run_id = r.id
			WHERE r.brand_id = ${data.project} AND r.id = ${data.id}::uuid
		`);
		return row
			? {
					version: row.version,
					queries: row.queries ?? [],
					text: row.text ?? extractTextContent(row.raw, extractorFor(row)),
				}
			: null;
	});
