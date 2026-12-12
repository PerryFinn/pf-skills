import { getCollection } from "astro:content";
import { toFumadocsSource } from "@fumadocs/astro/source";
import { llms, loader } from "fumadocs-core/source";

import { docsRoute } from "./shared";
import type { SkillDirectoryItem } from "./skill-types";
import { createSkillSource } from "./skills/source";

export const source = loader({
	source: {
		docs: toFumadocsSource(
			await getCollection("docs"),
			await getCollection("meta")
		),
		skills: createSkillSource(
			(await getCollection("skills")).map((entry) => entry.data)
		),
	},
	baseUrl: docsRoute,
});

export function getSkillDirectoryItems(): SkillDirectoryItem[] {
	return source
		.getPages()
		.flatMap((page): SkillDirectoryItem[] => {
			if (page.type !== "skills" || !page.data.skill) {
				return [];
			}
			const { description, skill } = page.data;
			return [
				{
					argumentHint: skill.argumentHint,
					brandColor: skill.brandColor,
					displayName: skill.displayName,
					fileCount: skill.fileCount,
					hasReferences: skill.hasReferences,
					installCommand: skill.installCommand,
					invocationMode: skill.invocationMode,
					referenceCount: skill.references.length,
					shortDescription: description ?? "",
					slug: skill.slug,
					url: page.url,
				},
			];
		})
		.sort((left, right) => left.slug.localeCompare(right.slug));
}

export const docsLlms = llms(source, {
	renderPage: async (page) => {
		const sections: string[] = [`# ${page.data.title} (${page.url})`];
		if (page.data.description) {
			sections.push(page.data.description);
		}
		if (page.type === "skills" && page.data.skill) {
			const { skill } = page.data;
			const metaLines = [
				`- Skill ID: \`${skill.slug}\``,
				`- Invocation: ${
					skill.invocationMode === "explicit-only"
						? "explicit-only (`disable-model-invocation: true`)"
						: "model-or-explicit"
				}`,
			];
			if (skill.argumentHint) {
				metaLines.push(`- Argument hint: \`${skill.argumentHint}\``);
			}
			if (skill.defaultPrompt) {
				metaLines.push(`- Default prompt: ${skill.defaultPrompt}`);
			}
			sections.push(
				`\`\`\`bash\n${skill.installCommand}\n\`\`\`\n\n${metaLines.join("\n")}`
			);
		}
		const processed = (await page.data.getText("processed")).trim();
		if (processed) {
			sections.push(processed);
		}
		return sections.join("\n\n");
	},
});
