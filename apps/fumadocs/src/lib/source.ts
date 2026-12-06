import { getCollection } from "astro:content";
import { toFumadocsSource } from "@fumadocs/astro/source";
import { llms, loader } from "fumadocs-core/source";

import { docsRoute } from "./shared";

export const source = loader({
	source: toFumadocsSource(
		await getCollection("docs"),
		await getCollection("meta")
	),
	baseUrl: docsRoute,
});

export const docsLlms = llms(source, {
	renderPage: async (page) => {
		const sections: string[] = [`# ${page.data.title} (${page.url})`];
		if (page.data.description) {
			sections.push(page.data.description);
		}
		if (page.data.skill) {
			const { skill } = page.data;
			const metaLines = [
				`- Skill ID: \`${skill.slug}\``,
				`- Namespace: \`${skill.namespace}\``,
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
