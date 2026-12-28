import { m } from "@/paraglide/messages";
export const projectPath = "/app/org/$org/brand/$brand";
export const questionsPath = `${projectPath}/visibility`;
export const answersPath = `${projectPath}/responses`;
export const sourcesPath = `${projectPath}/citations`;
export const views = [
	{ to: projectPath, label: m.overview },
	{ to: questionsPath, label: m.questions },
	{ to: answersPath, label: m.answers },
	{ to: sourcesPath, label: m.sources },
] as const;
export const settings = [
	{ to: `${projectPath}/settings/brand`, label: m.project },
	{ to: `${projectPath}/settings/competitors`, label: m.competitors },
	{ to: `${projectPath}/settings/prompts`, label: m.questions },
	{ to: `${projectPath}/settings/llms`, label: m.engines },
] as const;
