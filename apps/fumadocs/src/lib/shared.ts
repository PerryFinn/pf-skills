import { createGetUrl } from "fumadocs-core/source";

export const appName = "pf-skills";
export const siteDescription =
	"个人维护的 Agent Skills 集合与中文使用文档，覆盖提交、架构、文档、审查与并行打磨等工作流。";
export const docsRoute = "/docs";
export const skillsRoute = `${docsRoute}/skills`;
export const docsImageRoute = "/og/docs";

export const gitConfig = {
	user: "PerryFinn",
	repo: "pf-skills",
	branch: "main",
};

export const installCommand = `npx skills add ${gitConfig.user}/${gitConfig.repo}`;

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
	const segments = [...page.slugs, "image.webp"];

	return { segments, url: getImageUrl(segments, page.locale) };
}
