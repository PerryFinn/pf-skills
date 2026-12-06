import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join, posix, resolve, sep } from "node:path";
import { stringify as stringifyYaml } from "yaml";

import { buildCatalogFromDisk } from "./generate-catalog";
import { type LoadSkillsOptions, resolveRepoRoot } from "./loader";
import { splitFrontmatter } from "./parser";
import {
	REPO_SLUG,
	type SkillCatalog,
	type SkillFileEntry,
	type SkillRecord,
} from "./schema";

const FENCE_REGEX = /^\s*(```|~~~)/;
const LINE_SPLIT_REGEX = /\r?\n/;
const HEADING_PREFIX_REGEX = /^(#{1,6})(\s+.*)$/;
const LEADING_H1_REGEX = /^#\s+[^\r\n]+(?:\r?\n)+/;
const INLINE_CODE_SPLIT_REGEX = /(`+[^`]*`+)/g;
const MARKDOWN_LINK_REGEX = /(!?\[[^\]]*\])\((<[^<>\r\n]+>|[^)\s]+)([^)]*)\)/g;
const URI_SCHEME_REGEX = /^[a-z][a-z0-9+.-]*:/i;
const LINK_SUFFIX_REGEX = /[?#]/;
const LINK_DESTINATION_PREFIX_REGEX = /\]\(\s*$/;
const MDX_PROSE_TOKEN_REGEX = /<(https?:\/\/[^\s<>]+)>|[<>{}]/gi;
const AUTOLINK_LABEL_ESCAPE_REGEX = /[[\]{}\\]/g;
const HAN_CHAR_REGEX = /\p{Script=Han}/u;

export interface SkillFrontmatterMeta {
	argumentHint?: string;
	bodyChars: number;
	bodyLines: number;
	brandColor?: string;
	defaultPrompt?: string;
	disableModelInvocation: boolean;
	displayName: string;
	fileCount: number;
	files: SkillFileEntry[];
	hasAssets: boolean;
	hasReferences: boolean;
	headingsCount: number;
	iconDataUri?: string;
	installCommand: string;
	invocationMode: SkillRecord["invocationMode"];
	namespace: SkillRecord["namespace"];
	references: {
		path: string;
		slug: string;
		title: string;
	}[];
	slug: string;
}

export interface RenderFumadocsOptions {
	skillsDir?: string;
}

export interface GenerateFumadocsOptions extends LoadSkillsOptions {
	check?: boolean;
	outDir?: string;
}

export interface GenerateFumadocsResult {
	deletedFiles: string[];
	driftedFiles: string[];
	outDir: string;
	skillCount: number;
	staleFiles: string[];
	writtenFiles: string[];
}

function escapeMdxSegment(segment: string): string {
	return segment.replace(
		MDX_PROSE_TOKEN_REGEX,
		(token, url: string | undefined, offset: number) => {
			if (!url) {
				return `\\${token}`;
			}
			if (LINK_DESTINATION_PREFIX_REGEX.test(segment.slice(0, offset))) {
				return token;
			}
			const label = url.replace(AUTOLINK_LABEL_ESCAPE_REGEX, "\\$&");
			return `[${label}](${token})`;
		}
	);
}

function escapeMdxProseLine(line: string): string {
	const parts = line.split(INLINE_CODE_SPLIT_REGEX);
	const rebuilt: string[] = [];

	for (const [index, part] of parts.entries()) {
		if (index % 2 === 1) {
			rebuilt.push(part);
		} else {
			rebuilt.push(escapeMdxSegment(part));
		}
	}

	return rebuilt.join("");
}

function rewriteSkillRelativeLinks(
	line: string,
	skill: SkillRecord,
	referenceSlugByPath: Map<string, string>,
	sourcePath: string
): string {
	return line.replace(
		MARKDOWN_LINK_REGEX,
		(fullMatch, label: string, destination: string, suffix: string) => {
			const href = destination.startsWith("<")
				? destination.slice(1, -1)
				: destination;
			if (
				URI_SCHEME_REGEX.test(href) ||
				href.startsWith("/") ||
				(sourcePath === "SKILL.md" && href.startsWith("#"))
			) {
				return fullMatch;
			}

			const suffixStart = href.search(LINK_SUFFIX_REGEX);
			const target = suffixStart < 0 ? href : href.slice(0, suffixStart);
			const queryAndFragment = suffixStart < 0 ? "" : href.slice(suffixStart);
			const targetPath = target
				? posix.join(posix.dirname(sourcePath), target)
				: sourcePath;
			const refSlug = referenceSlugByPath.get(targetPath);

			if (refSlug && !queryAndFragment) {
				return `${label}(#ref-${refSlug}${suffix})`;
			}

			const githubUrl = `https://github.com/${REPO_SLUG}/blob/main/skills/${skill.slug}/${targetPath.replaceAll(" ", "%20")}${queryAndFragment}`;
			return `${label}(${githubUrl}${suffix})`;
		}
	);
}

export function sanitizeMarkdownForMdx(
	markdown: string,
	skill: SkillRecord,
	referenceSlugByPath: Map<string, string>,
	sourcePath = "SKILL.md"
): string {
	const outputLines: string[] = [];
	let inFence = false;

	for (const line of markdown.split(LINE_SPLIT_REGEX)) {
		if (FENCE_REGEX.test(line)) {
			inFence = !inFence;
			outputLines.push(line);
			continue;
		}
		if (inFence) {
			outputLines.push(line);
			continue;
		}

		const rewritten = rewriteSkillRelativeLinks(
			line,
			skill,
			referenceSlugByPath,
			sourcePath
		);
		outputLines.push(escapeMdxProseLine(rewritten));
	}

	return outputLines.join("\n").trim();
}

function renderFrontmatter(data: {
	description: string;
	lang: "en" | "zh-CN";
	skill?: SkillFrontmatterMeta;
	sourceFile?: string;
	title: string;
}): string {
	const yamlBlock = stringifyYaml(data).trimEnd();
	return `---\n${yamlBlock}\n---`;
}

function escapeTableCell(value: string): string {
	return value
		.replace(/\|/g, "\\|")
		.replace(/\r?\n/g, " ")
		.replace(/</g, "\\<")
		.replace(/>/g, "\\>")
		.replace(/\{/g, "\\{")
		.replace(/\}/g, "\\}");
}

function escapeJsxAttr(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll('"', "&quot;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");
}

function loadSkillIconDataUri(
	skill: SkillRecord,
	skillsDir?: string
): string | undefined {
	if (!skillsDir) {
		return undefined;
	}
	const iconPath = skill.iconLarge ?? skill.iconSmall;
	if (!iconPath?.toLowerCase().endsWith(".svg")) {
		return undefined;
	}
	const skillRoot = resolve(skillsDir, skill.slug);
	const resolvedIcon = resolve(skillRoot, iconPath);
	if (
		!(resolvedIcon.startsWith(`${skillRoot}${sep}`) && existsSync(resolvedIcon))
	) {
		return undefined;
	}
	const svgContent = readFileSync(resolvedIcon, "utf8").trim();
	if (!svgContent.startsWith("<svg")) {
		return undefined;
	}
	const base64 = Buffer.from(svgContent, "utf8").toString("base64");
	return `data:image/svg+xml;base64,${base64}`;
}

function renderMetaJson(catalog: SkillCatalog): string {
	const meta = {
		title: "Skills",
		pages: ["index", ...catalog.skills.map((skill) => skill.slug)],
	};
	return `${JSON.stringify(meta, null, 2)}\n`;
}

function renderSkillsIndexMdx(catalog: SkillCatalog): string {
	const frontmatter = renderFrontmatter({
		title: "Skills 索引",
		description:
			"个人维护的 Agent Skills 目录与说明，由根目录 skills/ 自动同步生成。",
		lang: "zh-CN",
	});

	const rows = catalog.skills.map((skill) => {
		const modeLabel =
			skill.invocationMode === "explicit-only" ? "显式调用" : "自动 / 显式";
		const nsLabel = skill.namespace === "pf" ? "`pf`" : "`general`";
		return `| [\`${skill.slug}\`](/docs/skills/${skill.slug}) | ${nsLabel} | ${modeLabel} | ${escapeTableCell(skill.shortDescription)} |`;
	});

	return `${frontmatter}

{/* Generated by @pf-skills/skills (generate-fumadocs). Do not edit manually. */}

本目录由根目录 \`skills/\` 自动同步生成，共收录 **${catalog.skills.length}** 个技能。

## 安装方式

\`\`\`bash
npx skills add ${REPO_SLUG}
\`\`\`

## 技能一览

| 技能 | 分类 | 触发策略 | 简介 |
| --- | --- | --- | --- |
${rows.join("\n")}
`;
}

function stripLeadingH1(markdown: string): string {
	return markdown.replace(LEADING_H1_REGEX, "").trim();
}

function demoteHeadings(markdown: string, offset: number): string {
	const output: string[] = [];
	let inFence = false;

	for (const line of markdown.split(LINE_SPLIT_REGEX)) {
		if (FENCE_REGEX.test(line)) {
			inFence = !inFence;
			output.push(line);
			continue;
		}
		if (inFence) {
			output.push(line);
			continue;
		}
		const match = HEADING_PREFIX_REGEX.exec(line);
		if (match) {
			const [, hashes = "#", rest = ""] = match;
			const nextDepth = Math.min(6, hashes.length + offset);
			output.push(`${"#".repeat(nextDepth)}${rest}`);
		} else {
			output.push(line);
		}
	}

	return output.join("\n");
}

function generatedSkillMarker(slug: string): string {
	return `{/* Generated from skills/${slug}/SKILL.md by @pf-skills/skills. Do not edit manually. */}`;
}

function buildSkillFrontmatterMeta(
	skill: SkillRecord,
	bodyWithoutH1: string,
	skillsDir?: string
): SkillFrontmatterMeta {
	const iconDataUri = loadSkillIconDataUri(skill, skillsDir);
	const bodyLines = bodyWithoutH1
		? bodyWithoutH1.split(LINE_SPLIT_REGEX).length
		: 0;

	const meta: SkillFrontmatterMeta = {
		slug: skill.slug,
		displayName: skill.displayName,
		namespace: skill.namespace,
		invocationMode: skill.invocationMode,
		disableModelInvocation: skill.disableModelInvocation,
		installCommand: skill.installCommand,
		hasReferences: skill.hasReferences,
		hasAssets: skill.hasAssets,
		fileCount: skill.fileCount,
		bodyLines,
		bodyChars: bodyWithoutH1.length,
		headingsCount: skill.headings.filter((heading) => heading.depth > 1).length,
		files: skill.files,
		references: skill.references.map((ref) => ({
			slug: ref.slug,
			title: ref.title,
			path: ref.path,
		})),
	};

	if (skill.argumentHint) {
		meta.argumentHint = skill.argumentHint;
	}
	if (skill.defaultPrompt) {
		meta.defaultPrompt = skill.defaultPrompt;
	}
	if (skill.brandColor) {
		meta.brandColor = skill.brandColor;
	}
	if (iconDataUri) {
		meta.iconDataUri = iconDataUri;
	}

	return meta;
}

function renderSkillPageMdx(skill: SkillRecord, skillsDir?: string): string {
	const sourceFile = `skills/${skill.slug}/SKILL.md`;
	const lang = HAN_CHAR_REGEX.test(skill.shortDescription) ? "zh-CN" : "en";
	const bodyWithoutH1 = stripLeadingH1(skill.body);
	const skillMeta = buildSkillFrontmatterMeta(skill, bodyWithoutH1, skillsDir);

	const frontmatter = renderFrontmatter({
		title: skill.displayName,
		description: skill.shortDescription,
		lang,
		sourceFile,
		skill: skillMeta,
	});

	const referenceSlugByPath = new Map<string, string>();
	for (const ref of skill.references) {
		referenceSlugByPath.set(ref.path, ref.slug);
	}

	const sanitizedBody = sanitizeMarkdownForMdx(
		bodyWithoutH1,
		skill,
		referenceSlugByPath
	);

	const sections: string[] = [
		frontmatter,
		generatedSkillMarker(skill.slug),
		sanitizedBody.length > 0 ? sanitizedBody : "",
	];

	if (skill.references.length > 0) {
		const refHeading = lang === "zh-CN" ? "## 参考文档" : "## References";
		const refBlocks: string[] = [refHeading];
		for (const ref of skill.references) {
			const refBodyWithoutH1 = stripLeadingH1(ref.body);
			const demotedBody = demoteHeadings(refBodyWithoutH1, 2);
			const sanitizedRefBody = sanitizeMarkdownForMdx(
				demotedBody,
				skill,
				referenceSlugByPath,
				ref.path
			);
			const refGithubUrl = `https://github.com/${REPO_SLUG}/blob/main/skills/${skill.slug}/${ref.path.replaceAll(" ", "%20")}`;
			const refId = `ref-${ref.slug}`;
			refBlocks.push(
				[
					`<SkillReference id="${escapeJsxAttr(refId)}" sourcePath="${escapeJsxAttr(ref.path)}" githubUrl="${escapeJsxAttr(refGithubUrl)}" lang="${lang}">`,
					"",
					`### ${escapeMdxProseLine(ref.title)}`,
					"",
					`<SkillReferenceBody id="${escapeJsxAttr(`${refId}-body`)}">`,
					"",
					sanitizedRefBody,
					"",
					"</SkillReferenceBody>",
					"",
					"</SkillReference>",
				].join("\n")
			);
		}
		sections.push(refBlocks.join("\n\n"));
	}

	return `${sections.filter((section) => section.length > 0).join("\n\n")}\n`;
}

export function renderFumadocsFiles(
	catalog: SkillCatalog,
	options: RenderFumadocsOptions = {}
): Map<string, string> {
	const files = new Map<string, string>();
	files.set("meta.json", renderMetaJson(catalog));
	files.set("index.mdx", renderSkillsIndexMdx(catalog));

	for (const skill of catalog.skills) {
		files.set(
			`${skill.slug}.mdx`,
			renderSkillPageMdx(skill, options.skillsDir)
		);
	}

	return files;
}

export function generateFumadocsSkillsDocs(
	options: GenerateFumadocsOptions = {}
): GenerateFumadocsResult {
	const repoRoot = options.repoRoot ? options.repoRoot : resolveRepoRoot();
	const skillsDir = options.skillsDir ?? join(repoRoot, "skills");
	const outDir =
		options.outDir ??
		join(repoRoot, "apps", "fumadocs", "content", "docs", "skills");
	const checkOnly = options.check ?? false;

	const catalog = buildCatalogFromDisk({
		repoRoot,
		skillsDir,
	});
	const expectedFiles = renderFumadocsFiles(catalog, { skillsDir });

	const driftedFiles: string[] = [];
	const staleFiles: string[] = [];
	const writtenFiles: string[] = [];
	const deletedFiles: string[] = [];

	for (const [fileName, expectedContent] of expectedFiles) {
		const targetPath = join(outDir, fileName);
		const existingContent = existsSync(targetPath)
			? readFileSync(targetPath, "utf8")
			: null;
		if (existingContent === expectedContent) {
			continue;
		}
		driftedFiles.push(fileName);
		if (!checkOnly) {
			mkdirSync(outDir, { recursive: true });
			writeFileSync(targetPath, expectedContent, "utf8");
			writtenFiles.push(fileName);
		}
	}

	const entries = existsSync(outDir)
		? readdirSync(outDir, { withFileTypes: true })
		: [];
	const extraPages = entries.filter(
		(entry) =>
			entry.isFile() &&
			entry.name.endsWith(".mdx") &&
			!expectedFiles.has(entry.name)
	);
	for (const { name } of extraPages) {
		const targetPath = join(outDir, name);
		const split = splitFrontmatter(readFileSync(targetPath, "utf8"));
		const marker = generatedSkillMarker(name.slice(0, -".mdx".length));
		if (!(split.ok && split.body.trimStart().startsWith(marker))) {
			continue;
		}
		staleFiles.push(name);
		if (!checkOnly) {
			rmSync(targetPath);
			deletedFiles.push(name);
		}
	}

	return {
		outDir,
		skillCount: catalog.skills.length,
		driftedFiles,
		staleFiles,
		writtenFiles,
		deletedFiles,
	};
}
