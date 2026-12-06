import { parse as parseYaml } from "yaml";
import type { z } from "zod";

import {
	type OpenAiYaml,
	openAiYamlSchema,
	type SkillFrontmatter,
	type SkillHeading,
	skillFrontmatterSchema,
} from "./schema";

const BOM_PREFIX_REGEX = /^\uFEFF/;
const LINE_SPLIT_REGEX = /\r?\n/;
const FRONTMATTER_REGEX = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const FENCE_REGEX = /^\s*(```|~~~)/;
const HEADING_REGEX = /^(#{1,6})\s+(.*?)\s*$/;
const MARKDOWN_LINK_TEXT_REGEX = /\[([^\]]*)\]\([^)]*\)/g;
const INLINE_EMPHASIS_REGEX = /[`*_~]/g;
const SLUG_STRIP_REGEX = /[^\p{L}\p{N}\s_-]/gu;
const WHITESPACE_REGEX = /\s/g;
const INLINE_CODE_REGEX = /`[^`]*`/g;
const MARKDOWN_LINK_REGEX = /(!?)\[[^\]]*\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g;
const URI_SCHEME_REGEX = /^[a-z][a-z0-9+.-]*:/i;

export interface ParsedFrontmatterSplit {
	body: string;
	bodyStartLine: number;
	frontmatterRaw: string;
	ok: true;
}

export interface FrontmatterSplitError {
	error: string;
	ok: false;
}

export interface MarkdownRelativeLink {
	anchor: string | null;
	href: string;
	isImage: boolean;
	line: number;
	target: string;
}

export interface ParsedSkillMarkdown {
	body: string;
	bodyStartLine: number;
	firstH1: string | null;
	frontmatter: SkillFrontmatter | null;
	frontmatterErrors: string[];
	headings: SkillHeading[];
	relativeLinks: MarkdownRelativeLink[];
}

export interface ParsedOpenAiYaml {
	data: OpenAiYaml | null;
	errors: string[];
}

function formatZodIssues(issues: z.core.$ZodIssue[]): string[] {
	return issues.map((issue) => {
		const path = issue.path.length > 0 ? issue.path.join(".") : "root";
		return `${path}: ${issue.message}`;
	});
}

export function splitFrontmatter(
	rawMarkdown: string
): ParsedFrontmatterSplit | FrontmatterSplitError {
	const normalized = rawMarkdown.replace(BOM_PREFIX_REGEX, "");
	if (!normalized.startsWith("---")) {
		return {
			ok: false,
			error: "SKILL.md must start with YAML frontmatter delimited by ---",
		};
	}

	const match = FRONTMATTER_REGEX.exec(normalized);
	if (!match) {
		return {
			ok: false,
			error: "SKILL.md frontmatter is missing a closing --- delimiter",
		};
	}

	const [fullMatch, frontmatterRaw = ""] = match;
	const body = normalized.slice(fullMatch.length);
	const bodyStartLine = fullMatch.split(LINE_SPLIT_REGEX).length;

	return {
		ok: true,
		frontmatterRaw,
		body,
		bodyStartLine,
	};
}

export function slugifyHeading(
	rawText: string,
	seen: Map<string, number>
): string {
	const plain = rawText
		.replace(MARKDOWN_LINK_TEXT_REGEX, "$1")
		.replace(INLINE_EMPHASIS_REGEX, "");
	const base = plain
		.trim()
		.toLowerCase()
		.replace(SLUG_STRIP_REGEX, "")
		.replace(WHITESPACE_REGEX, "-");
	const count = seen.get(base) ?? 0;
	seen.set(base, count + 1);
	return count > 0 ? `${base}-${count}` : base;
}

export function extractHeadings(markdown: string): SkillHeading[] {
	const headings: SkillHeading[] = [];
	const seen = new Map<string, number>();
	let inFence = false;

	for (const line of markdown.split(LINE_SPLIT_REGEX)) {
		if (FENCE_REGEX.test(line)) {
			inFence = !inFence;
			continue;
		}
		if (inFence) {
			continue;
		}
		const match = HEADING_REGEX.exec(line);
		if (!match) {
			continue;
		}
		const [, hashes, text] = match;
		if (!(hashes && text)) {
			continue;
		}
		const cleanText = text.replace(MARKDOWN_LINK_TEXT_REGEX, "$1").trim();
		headings.push({
			depth: hashes.length,
			text: cleanText,
			slug: slugifyHeading(text, seen),
		});
	}

	return headings;
}

function parseRelativeLinkMatch(
	match: RegExpExecArray,
	lineNumber: number
): MarkdownRelativeLink | null {
	const [, bang, href] = match;
	if (!href || URI_SCHEME_REGEX.test(href) || href.startsWith("//")) {
		return null;
	}
	const hashIndex = href.indexOf("#");
	const rawTarget = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
	const anchor = hashIndex >= 0 ? href.slice(hashIndex + 1) : null;
	const [target = ""] = rawTarget.split("?");

	return {
		href,
		target,
		anchor: anchor && anchor.length > 0 ? anchor : null,
		line: lineNumber,
		isImage: bang === "!",
	};
}

export function extractRelativeLinks(
	markdown: string,
	startLine = 1
): MarkdownRelativeLink[] {
	const links: MarkdownRelativeLink[] = [];
	let inFence = false;
	const lines = markdown.split(LINE_SPLIT_REGEX);

	for (const [index, rawLine] of lines.entries()) {
		if (FENCE_REGEX.test(rawLine)) {
			inFence = !inFence;
			continue;
		}
		if (inFence) {
			continue;
		}

		const lineWithoutInlineCode = rawLine.replace(INLINE_CODE_REGEX, "");
		const lineNumber = startLine + index;

		for (const match of lineWithoutInlineCode.matchAll(MARKDOWN_LINK_REGEX)) {
			const parsed = parseRelativeLinkMatch(match, lineNumber);
			if (parsed) {
				links.push(parsed);
			}
		}
	}

	return links;
}

export function parseSkillMarkdown(rawMarkdown: string): ParsedSkillMarkdown {
	const split = splitFrontmatter(rawMarkdown);
	if (!split.ok) {
		const headings = extractHeadings(rawMarkdown);
		const firstH1 = headings.find((h) => h.depth === 1)?.text ?? null;
		return {
			frontmatter: null,
			frontmatterErrors: [split.error],
			body: rawMarkdown,
			bodyStartLine: 1,
			firstH1,
			headings,
			relativeLinks: extractRelativeLinks(rawMarkdown, 1),
		};
	}

	const headings = extractHeadings(split.body);
	const firstH1 = headings.find((h) => h.depth === 1)?.text ?? null;
	const relativeLinks = extractRelativeLinks(split.body, split.bodyStartLine);

	let parsedYaml: unknown;
	try {
		parsedYaml = parseYaml(split.frontmatterRaw);
	} catch (error) {
		const message =
			error instanceof Error ? error.message : "Invalid YAML frontmatter";
		return {
			frontmatter: null,
			frontmatterErrors: [`Invalid YAML frontmatter: ${message}`],
			body: split.body.trim(),
			bodyStartLine: split.bodyStartLine,
			firstH1,
			headings,
			relativeLinks,
		};
	}

	const result = skillFrontmatterSchema.safeParse(parsedYaml);
	if (!result.success) {
		return {
			frontmatter: null,
			frontmatterErrors: formatZodIssues(result.error.issues),
			body: split.body.trim(),
			bodyStartLine: split.bodyStartLine,
			firstH1,
			headings,
			relativeLinks,
		};
	}

	return {
		frontmatter: result.data,
		frontmatterErrors: [],
		body: split.body.trim(),
		bodyStartLine: split.bodyStartLine,
		firstH1,
		headings,
		relativeLinks,
	};
}

export function parseOpenAiYaml(rawYaml: string): ParsedOpenAiYaml {
	let parsed: unknown;
	try {
		parsed = parseYaml(rawYaml);
	} catch (error) {
		const message = error instanceof Error ? error.message : "Invalid YAML";
		return {
			data: null,
			errors: [`Invalid YAML: ${message}`],
		};
	}

	const normalized = parsed ?? {};
	const result = openAiYamlSchema.safeParse(normalized);
	if (!result.success) {
		return {
			data: null,
			errors: formatZodIssues(result.error.issues),
		};
	}

	return {
		data: result.data,
		errors: [],
	};
}
