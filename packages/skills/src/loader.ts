import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, posix, relative, resolve } from "node:path";

import {
	extractHeadings,
	extractRelativeLinks,
	type MarkdownRelativeLink,
	type ParsedOpenAiYaml,
	type ParsedSkillMarkdown,
	parseOpenAiYaml,
	parseSkillMarkdown,
} from "./parser";
import {
	REPO_SLUG,
	type SkillFileEntry,
	type SkillFileKind,
	type SkillInvocationMode,
	type SkillNamespace,
	type SkillRecord,
	type SkillReferenceDoc,
} from "./schema";

const IGNORED_ENTRIES = new Set([".DS_Store", "Thumbs.db", "node_modules"]);
const REFERENCES_PREFIX_REGEX = /^references\//;
const REFERENCE_SLUG_STRIP_REGEX = /\.md$/i;
const LEADING_DOT_SLASH_REGEX = /^\.\//;
const NON_SLUG_CHARS_REGEX = /[^a-z0-9]+/g;
const TRIM_HYPHENS_REGEX = /^-+|-+$/g;

export interface LoadedMarkdownFile {
	headings: SkillReferenceDoc["headings"];
	raw: string;
	relativeLinks: MarkdownRelativeLink[];
	relativePath: string;
}

export interface LoadedSkillDirectory {
	contentHash: string;
	dirPath: string;
	files: SkillFileEntry[];
	hasOpenAiYaml: boolean;
	hasSkillMd: boolean;
	markdownFiles: LoadedMarkdownFile[];
	openAiYamlPath: string;
	openAiYamlRaw: string | null;
	parsedOpenAi: ParsedOpenAiYaml | null;
	parsedSkill: ParsedSkillMarkdown | null;
	references: SkillReferenceDoc[];
	skillMdRaw: string | null;
	slug: string;
}

export interface LoadSkillsOptions {
	repoRoot?: string;
	skillsDir?: string;
}

export function resolveRepoRoot(startDir = process.cwd()): string {
	let current = resolve(startDir);

	for (;;) {
		const hasSkills = existsSync(join(current, "skills"));
		const hasPackageJson = existsSync(join(current, "package.json"));
		if (hasSkills && hasPackageJson) {
			return current;
		}
		const parent = dirname(current);
		if (parent === current) {
			throw new Error(
				`Could not locate repository root containing skills/ from "${startDir}"`
			);
		}
		current = parent;
	}
}

export function discoverSkillDirs(skillsDir: string): string[] {
	if (!existsSync(skillsDir)) {
		return [];
	}

	const names: string[] = [];
	for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
		if (entry.name.startsWith(".") || IGNORED_ENTRIES.has(entry.name)) {
			continue;
		}
		if (entry.isDirectory()) {
			names.push(entry.name);
		}
	}

	return names.sort((left, right) => left.localeCompare(right));
}

function walkFiles(dir: string): string[] {
	const results: string[] = [];

	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (IGNORED_ENTRIES.has(entry.name)) {
			continue;
		}
		const fullPath = join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...walkFiles(fullPath));
		} else if (entry.isFile()) {
			results.push(fullPath);
		}
	}

	return results.sort((left, right) => left.localeCompare(right));
}

function toPosixRelative(fromDir: string, fullPath: string): string {
	return relative(fromDir, fullPath).split("\\").join("/");
}

function classifySkillFile(relativePath: string): SkillFileKind {
	if (relativePath === "SKILL.md") {
		return "skill";
	}
	if (relativePath === "agents/openai.yaml") {
		return "openai-config";
	}
	if (relativePath.startsWith("references/") && relativePath.endsWith(".md")) {
		return "reference";
	}
	if (relativePath.startsWith("assets/")) {
		return "asset";
	}
	return "extra";
}

function toReferenceSlug(relativePath: string): string {
	const normalized = relativePath
		.replace(REFERENCES_PREFIX_REGEX, "")
		.replace(REFERENCE_SLUG_STRIP_REGEX, "")
		.toLowerCase()
		.replace(NON_SLUG_CHARS_REGEX, "-")
		.replace(TRIM_HYPHENS_REGEX, "");

	return normalized || "reference";
}

function buildReferenceDoc(
	relativePath: string,
	raw: string
): SkillReferenceDoc {
	const body = raw.trim();
	const headings = extractHeadings(body);
	const fallbackTitle = basename(relativePath).replace(
		REFERENCE_SLUG_STRIP_REGEX,
		""
	);
	const title = headings.find((h) => h.depth === 1)?.text ?? fallbackTitle;

	return {
		path: relativePath,
		slug: toReferenceSlug(relativePath),
		title,
		body,
		headings,
	};
}

export function loadSkillDirectory(
	skillDir: string,
	slugOverride?: string
): LoadedSkillDirectory {
	const slug = slugOverride ?? basename(skillDir);
	const allFilePaths = walkFiles(skillDir);
	const hash = createHash("sha256");

	const files: SkillFileEntry[] = [];
	const markdownFiles: LoadedMarkdownFile[] = [];
	const references: SkillReferenceDoc[] = [];

	let skillMdRaw: string | null = null;
	let parsedSkill: ParsedSkillMarkdown | null = null;
	let openAiYamlRaw: string | null = null;
	let parsedOpenAi: ParsedOpenAiYaml | null = null;

	for (const fullPath of allFilePaths) {
		const relativePath = toPosixRelative(skillDir, fullPath);
		const contentBytes = readFileSync(fullPath);
		const fileStat = statSync(fullPath);

		hash.update(relativePath);
		hash.update("\0");
		hash.update(contentBytes);
		hash.update("\0");

		const kind = classifySkillFile(relativePath);
		files.push({
			path: relativePath,
			kind,
			size: fileStat.size,
		});

		if (relativePath === "SKILL.md") {
			skillMdRaw = contentBytes.toString("utf8");
			parsedSkill = parseSkillMarkdown(skillMdRaw);
			markdownFiles.push({
				relativePath,
				raw: skillMdRaw,
				headings: parsedSkill.headings,
				relativeLinks: parsedSkill.relativeLinks,
			});
			continue;
		}

		if (relativePath === "agents/openai.yaml") {
			openAiYamlRaw = contentBytes.toString("utf8");
			parsedOpenAi = parseOpenAiYaml(openAiYamlRaw);
			continue;
		}

		if (relativePath.endsWith(".md")) {
			const rawMd = contentBytes.toString("utf8");
			const headings = extractHeadings(rawMd);
			const relativeLinks = extractRelativeLinks(rawMd, 1);
			markdownFiles.push({
				relativePath,
				raw: rawMd,
				headings,
				relativeLinks,
			});

			if (kind === "reference" || relativePath === "subagent.md") {
				references.push(buildReferenceDoc(relativePath, rawMd));
			}
		}
	}

	return {
		slug,
		dirPath: skillDir,
		hasSkillMd: skillMdRaw !== null,
		skillMdRaw,
		parsedSkill,
		hasOpenAiYaml: openAiYamlRaw !== null,
		openAiYamlPath: join(skillDir, "agents", "openai.yaml"),
		openAiYamlRaw,
		parsedOpenAi,
		files,
		markdownFiles,
		references,
		contentHash: hash.digest("hex"),
	};
}

export function loadAllSkills(options: LoadSkillsOptions = {}): {
	repoRoot: string;
	skillsDir: string;
	skills: LoadedSkillDirectory[];
} {
	const skillsDir = options.skillsDir
		? resolve(options.skillsDir)
		: join(
				options.repoRoot ? resolve(options.repoRoot) : resolveRepoRoot(),
				"skills"
			);
	const repoRoot = options.repoRoot
		? resolve(options.repoRoot)
		: dirname(skillsDir);

	const slugs = discoverSkillDirs(skillsDir);
	const skills = slugs.map((slug) =>
		loadSkillDirectory(join(skillsDir, slug), slug)
	);

	return {
		repoRoot,
		skillsDir,
		skills,
	};
}

function normalizeRelativeAssetPath(value: string | undefined): string | null {
	if (!value) {
		return null;
	}
	const cleaned = posix.normalize(value.replace(LEADING_DOT_SLASH_REGEX, ""));
	return cleaned;
}

export function toSkillRecord(loaded: LoadedSkillDirectory): SkillRecord {
	const frontmatter = loaded.parsedSkill?.frontmatter;
	if (!(loaded.parsedSkill && frontmatter)) {
		throw new Error(
			`Cannot build SkillRecord for "${loaded.slug}": invalid or missing SKILL.md frontmatter`
		);
	}

	const openAi = loaded.parsedOpenAi?.data;
	const openAiInterface = openAi?.interface;
	const openAiPolicy = openAi?.policy;

	const disableModelInvocation =
		frontmatter["disable-model-invocation"] ?? false;
	const allowImplicitInvocation =
		openAiPolicy?.allow_implicit_invocation ?? !disableModelInvocation;
	const invocationMode: SkillInvocationMode = disableModelInvocation
		? "explicit-only"
		: "model-or-explicit";
	const namespace: SkillNamespace = loaded.slug.startsWith("pf-")
		? "pf"
		: "general";
	const displayName =
		openAiInterface?.display_name ??
		loaded.parsedSkill.firstH1 ??
		frontmatter.name;
	const shortDescription =
		openAiInterface?.short_description ?? frontmatter.description;

	const hasReferences = loaded.references.length > 0;
	const hasAssets = loaded.files.some((file) => file.kind === "asset");

	return {
		slug: loaded.slug,
		name: frontmatter.name,
		displayName,
		description: frontmatter.description,
		shortDescription,
		namespace,
		invocationMode,
		disableModelInvocation,
		allowImplicitInvocation,
		argumentHint: frontmatter["argument-hint"] ?? null,
		defaultPrompt: openAiInterface?.default_prompt ?? null,
		brandColor: openAiInterface?.brand_color ?? null,
		iconSmall: normalizeRelativeAssetPath(openAiInterface?.icon_small),
		iconLarge: normalizeRelativeAssetPath(openAiInterface?.icon_large),
		installCommand: `npx skills add ${REPO_SLUG} --skill ${loaded.slug}`,
		hasReferences,
		hasAssets,
		fileCount: loaded.files.length,
		contentHash: loaded.contentHash,
		body: loaded.parsedSkill.body,
		headings: loaded.parsedSkill.headings,
		references: loaded.references,
		files: loaded.files,
	};
}
