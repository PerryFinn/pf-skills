import { posix } from "node:path";
import { REPO_SLUG, type SkillRecord } from "@pf-skills/skills/schema";

const FENCE_REGEX = /^\s*(```|~~~)/;
const LINE_SPLIT_REGEX = /\r?\n/;
const HEADING_PREFIX_REGEX = /^(#{1,6})(\s+.*)$/;
const LEADING_H1_REGEX = /^#\s+[^\r\n]+(?:\r?\n)+/;
const INLINE_CODE_SPLIT_REGEX = /(`+[^`]*`+)/g;
const INLINE_CODE_OR_LINK_REGEX =
	/`+[^`]*`+|(!?\[[^\]]*\])\((<[^<>\r\n]+>|[^)\s]+)([^)]*)\)/g;
const URI_SCHEME_REGEX = /^[a-z][a-z0-9+.-]*:/i;
const LINK_SUFFIX_REGEX = /[?#]/;
const LINK_DESTINATION_PREFIX_REGEX = /\]\(\s*$/;
const MDX_PROSE_TOKEN_REGEX = /<(https?:\/\/[^\s<>]+)>|[<>{}]/gi;
const AUTOLINK_LABEL_ESCAPE_REGEX = /[[\]{}\\]/g;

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
		INLINE_CODE_OR_LINK_REGEX,
		(
			fullMatch,
			label: string | undefined,
			destination: string,
			suffix: string
		) => {
			if (!label) {
				return fullMatch;
			}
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

function sanitizeMarkdownForMdx(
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
			sourcePath === "SKILL.md" ? line : demoteReferenceHeading(line),
			skill,
			referenceSlugByPath,
			sourcePath
		);
		outputLines.push(escapeMdxProseLine(rewritten));
	}

	return outputLines.join("\n").trim();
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

export function stripLeadingH1(markdown: string): string {
	return markdown.replace(LEADING_H1_REGEX, "").trim();
}

// Reference titles are h3, so their first h2 becomes an h4.
function demoteReferenceHeading(line: string): string {
	return line.replace(
		HEADING_PREFIX_REGEX,
		(_, hashes: string, rest: string) =>
			"#".repeat(Math.min(6, hashes.length + 2)) + rest
	);
}

export function renderSkillBody(
	skill: SkillRecord,
	bodyWithoutH1: string,
	lang: string
) {
	const referenceSlugByPath = new Map<string, string>();
	for (const ref of skill.references) {
		referenceSlugByPath.set(ref.path, ref.slug);
	}

	const sanitizedBody = sanitizeMarkdownForMdx(
		bodyWithoutH1,
		skill,
		referenceSlugByPath
	);

	const sections = [sanitizedBody];
	if (skill.references.length > 0) {
		const refHeading = lang === "zh-CN" ? "## 参考文档" : "## References";
		const refBlocks: string[] = [refHeading];
		for (const ref of skill.references) {
			const sanitizedRefBody = sanitizeMarkdownForMdx(
				stripLeadingH1(ref.body),
				skill,
				referenceSlugByPath,
				ref.path
			);
			const refGithubUrl = `https://github.com/${REPO_SLUG}/blob/main/skills/${skill.slug}/${ref.path.replaceAll(" ", "%20")}`;
			const refId = `ref-${ref.slug}`;
			refBlocks.push(
				[
					`<SkillReference id="${escapeJsxAttr(refId)}" sourcePath="${escapeJsxAttr(ref.path)}" githubUrl="${escapeJsxAttr(refGithubUrl)}" lang="${lang}">`,
					`### ${escapeMdxProseLine(ref.title)}`,
					"",
					`<SkillReferenceBody id="${escapeJsxAttr(`${refId}-body`)}">`,
					sanitizedRefBody,
					"</SkillReferenceBody>",
					"</SkillReference>",
				].join("\n")
			);
		}
		sections.push(refBlocks.join("\n\n"));
	}

	return sections.join("\n\n");
}

export function renderIndexBody(skills: SkillRecord[]) {
	const rows = skills.map((skill) => {
		const modeLabel =
			skill.invocationMode === "explicit-only" ? "显式调用" : "自动 / 显式";
		return `| [\`${skill.slug}\`](/docs/skills/${skill.slug}) | ${modeLabel} | ${escapeTableCell(skill.shortDescription)} |`;
	});

	return `本目录从仓库根目录 \`skills/\` 直接读取，共收录 **${skills.length}** 个技能。

## 安装方式

\`\`\`bash
npx skills add ${REPO_SLUG}
\`\`\`

## 技能一览

| 技能 | 触发策略 | 简介 |
| --- | --- | --- |
${rows.join("\n")}
`;
}
