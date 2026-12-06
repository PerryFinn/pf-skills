import { createGetUrl } from "fumadocs-core/source";

export const appName = "Astro";
export const docsRoute = "/docs";
export const docsImageRoute = "/og/docs";

export const gitConfig = {
	user: "PerryFinn",
	repo: "pf-skills",
	branch: "main",
};

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
	const segments = [...page.slugs, "image.webp"];

	return { segments, url: getImageUrl(segments, page.locale) };
}
