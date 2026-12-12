import { readFile } from "node:fs/promises";
import unicodeRanges from "@fontsource-variable/noto-sans-sc/unicode.json";
import type { APIRoute, GetStaticPaths, InferGetStaticPropsType } from "astro";
import type { FontLoader } from "takumi-js";
import { ImageResponse } from "takumi-js/response";

import { renderOgCard } from "@/lib/og-card";
import { appName } from "@/lib/shared";
import { source } from "@/lib/source";

const fontDirectory = new URL(
	"files/",
	import.meta.resolve("@fontsource-variable/noto-sans-sc/package.json")
);
const chineseFonts = Object.entries(unicodeRanges).map<FontLoader>(
	([subset, ranges]) => {
		const subsetName = subset.startsWith("[") ? subset.slice(1, -1) : subset;
		const fileName = `noto-sans-sc-${subsetName}-wght-normal.woff2`;
		return {
			key: fileName,
			name: "Noto Sans SC",
			data: () => readFile(new URL(fileName, fontDirectory)),
			unicodeRange: ranges.split(",").map((range) => {
				const [start, end = start] = range.slice(2).split("-");
				return [Number.parseInt(start, 16), Number.parseInt(end, 16)];
			}),
		};
	}
);

export const prerender = true;

export const getStaticPaths = (() =>
	source.getPages().map((page) => ({
		params: { slug: decodeURI(page.slugs.join("/")) || undefined },
		props: { page },
	}))) satisfies GetStaticPaths;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({
	props: { page },
}) =>
	new ImageResponse(
		renderOgCard({
			title: page.data.title,
			description: page.data.description,
			site: appName,
			skill: page.type === "skills" ? page.data.skill : undefined,
		}),
		{
			width: 1200,
			height: 630,
			format: "webp",
			loadFallbackFonts: () => chineseFonts,
		}
	);
