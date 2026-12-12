import type { MetaData, StaticSource } from "fumadocs-core/source";
import type { SkillPageMeta } from "../skill-types";
import { compileSkillPage } from "./compile";
import type { SiteSkill } from "./loader";
import { renderIndexBody, renderSkillBody, stripLeadingH1 } from "./markdown";

const HAN_CHAR_REGEX = /\p{Script=Han}/u;
const LINE_SPLIT_REGEX = /\r?\n/;

interface SkillPage {
	body: string;
	description: string;
	lang: string;
	skill?: SkillPageMeta;
	sourceFile: string;
	title: string;
}

function skillPage(skill: SiteSkill): SkillPage {
	const lang = HAN_CHAR_REGEX.test(skill.shortDescription) ? "zh-CN" : "en";
	const body = stripLeadingH1(skill.body);
	return {
		title: skill.displayName,
		description: skill.shortDescription,
		lang,
		sourceFile: `skills/${skill.slug}/SKILL.md`,
		body: renderSkillBody(skill, body, lang),
		skill: {
			slug: skill.slug,
			displayName: skill.displayName,
			invocationMode: skill.invocationMode,
			disableModelInvocation: skill.disableModelInvocation,
			installCommand: skill.installCommand,
			hasReferences: skill.hasReferences,
			hasAssets: skill.hasAssets,
			fileCount: skill.fileCount,
			bodyLines: body ? body.split(LINE_SPLIT_REGEX).length : 0,
			bodyChars: body.length,
			headingsCount: skill.headings.filter((heading) => heading.depth > 1)
				.length,
			files: skill.files,
			references: skill.references.map(({ slug, title, path }) => ({
				slug,
				title,
				path,
			})),
			argumentHint: skill.argumentHint ?? undefined,
			defaultPrompt: skill.defaultPrompt ?? undefined,
			brandColor: skill.brandColor ?? undefined,
			iconDataUri: skill.iconDataUri,
		},
	};
}

function virtualPage({ body, ...metadata }: SkillPage) {
	let compiled: ReturnType<typeof compileSkillPage> | undefined;
	const load = () => {
		compiled ??= compileSkillPage(body);
		return compiled;
	};

	return {
		type: "page" as const,
		path: `skills/${metadata.skill?.slug ?? "index"}.md`,
		data: {
			...metadata,
			load,
			structuredData: async () => (await load()).structuredData,
			getText: async (format: "raw" | "processed") =>
				format === "raw" ? body : (await load()).markdown,
		},
	};
}

export function createSkillSource(records: SiteSkill[]): StaticSource<{
	pageData: ReturnType<typeof virtualPage>["data"];
	metaData: MetaData;
}> {
	const skills = records.toSorted((left, right) =>
		left.slug.localeCompare(right.slug)
	);
	const index = virtualPage({
		title: "Skills 索引",
		description: "个人维护的 Agent Skills 目录与说明。",
		sourceFile: "README.md",
		lang: "zh-CN",
		body: renderIndexBody(skills),
	});

	return {
		files: [index, ...skills.map((skill) => virtualPage(skillPage(skill)))],
	};
}
