import { existsSync, readFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
	discoverSkillDirs,
	loadSkillDirectory,
	toSkillRecord,
} from "@pf-skills/skills/loader";
import type { SkillRecord } from "@pf-skills/skills/schema";
import type { Loader } from "astro/loaders";

export type SiteSkill = SkillRecord & { iconDataUri?: string };

function readIcon(directory: string, skill: SkillRecord) {
	const icon = skill.iconLarge ?? skill.iconSmall;
	if (!icon?.toLowerCase().endsWith(".svg")) {
		return;
	}
	const path = resolve(directory, icon);
	if (!(path.startsWith(`${directory}${sep}`) && existsSync(path))) {
		return;
	}
	const svg = readFileSync(path, "utf8").trim();
	if (svg.startsWith("<svg")) {
		return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
	}
}

export function readSkill(directory: string): SiteSkill {
	const skill = toSkillRecord(loadSkillDirectory(directory));
	return { ...skill, iconDataUri: readIcon(directory, skill) };
}

export const skillLoader: Loader = {
	name: "pf-skills",
	async load({ config, parseData, store, watcher, logger }) {
		const root = fileURLToPath(new URL("../../skills/", config.root));

		async function refresh(slug: string) {
			const directory = join(root, slug);
			if (!existsSync(join(directory, "SKILL.md"))) {
				store.delete(slug);
				return;
			}
			const data = await parseData({ id: slug, data: readSkill(directory) });
			store.set({ id: slug, data });
		}

		store.clear();
		await Promise.all(discoverSkillDirs(root).map(refresh));

		watcher?.add(root);
		watcher?.on("all", async (_event, path) => {
			const [slug] = relative(root, path).split(sep);
			if (!slug || slug.startsWith(".")) {
				return;
			}
			try {
				await refresh(slug);
			} catch (error) {
				logger.error(String(error));
			}
		});
	},
};
