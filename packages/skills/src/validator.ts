import { existsSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";

import { evaluateCodexPolicy } from "./codex-policy";
import {
	type LoadedMarkdownFile,
	type LoadedSkillDirectory,
	type LoadSkillsOptions,
	loadAllSkills,
} from "./loader";
import {
	SKILL_NAME_MAX_LENGTH,
	SKILL_NAME_PATTERN,
	SKILL_NAME_PREFIX,
	type ValidationIssue,
} from "./schema";

const README_SKILL_LINK_REGEX =
	/\]\(\.?\/?skills\/([^/\s)]+)\/SKILL\.md(?:#[^)\s]*)?\)/g;
const TRAILING_SLASH_REGEX = /\/$/;

export interface ValidateSkillOptions {
	requirePfPrefix?: boolean;
}

export interface ValidateSkillsOptions
	extends LoadSkillsOptions,
		ValidateSkillOptions {
	checkReadme?: boolean;
	readmePath?: string;
}

export interface ValidationReport {
	errors: ValidationIssue[];
	issues: ValidationIssue[];
	ok: boolean;
	skillCount: number;
	warnings: ValidationIssue[];
}

function resolveInsideSkill(
	fromRelativeFile: string,
	target: string
): string | null {
	const baseDir = posix.dirname(fromRelativeFile);
	const joined =
		baseDir === "."
			? posix.normalize(target)
			: posix.normalize(posix.join(baseDir, target));
	const cleaned = joined.replace(TRAILING_SLASH_REGEX, "");
	if (
		cleaned === ".." ||
		cleaned.startsWith("../") ||
		cleaned.startsWith("/")
	) {
		return null;
	}
	return cleaned;
}

function validateSkillNaming(
	skill: LoadedSkillDirectory,
	issues: ValidationIssue[],
	requirePfPrefix: boolean
): void {
	const skillFile = `skills/${skill.slug}/SKILL.md`;
	if (
		!SKILL_NAME_PATTERN.test(skill.slug) ||
		skill.slug.length > SKILL_NAME_MAX_LENGTH
	) {
		issues.push({
			code: "INVALID_FOLDER_NAME",
			severity: "error",
			skill: skill.slug,
			file: `skills/${skill.slug}`,
			message: `Folder name "${skill.slug}" must match ${SKILL_NAME_PATTERN.source} and be at most ${SKILL_NAME_MAX_LENGTH} characters`,
		});
	}

	if (requirePfPrefix && !skill.slug.startsWith(SKILL_NAME_PREFIX)) {
		issues.push({
			code: "MISSING_PF_PREFIX",
			severity: "error",
			skill: skill.slug,
			file: `skills/${skill.slug}`,
			message: `Folder name "${skill.slug}" must start with "${SKILL_NAME_PREFIX}"`,
		});
	}

	if (!(skill.hasSkillMd && skill.parsedSkill)) {
		issues.push({
			code: "MISSING_SKILL_MD",
			severity: "error",
			skill: skill.slug,
			file: skillFile,
			message: `Missing required SKILL.md in skills/${skill.slug}`,
		});
		return;
	}

	for (const err of skill.parsedSkill.frontmatterErrors) {
		issues.push({
			code: "INVALID_FRONTMATTER",
			severity: "error",
			skill: skill.slug,
			file: skillFile,
			message: err,
		});
	}

	const { frontmatter } = skill.parsedSkill;
	if (frontmatter && frontmatter.name !== skill.slug) {
		issues.push({
			code: "NAME_MISMATCH",
			severity: "error",
			skill: skill.slug,
			file: skillFile,
			message: `Frontmatter name "${frontmatter.name}" must match folder name "${skill.slug}"`,
		});
	}
}

function validateOpenAiConfig(
	skill: LoadedSkillDirectory,
	issues: ValidationIssue[]
): void {
	const openAiFile = `skills/${skill.slug}/agents/openai.yaml`;

	if (skill.hasOpenAiYaml && skill.parsedOpenAi) {
		for (const err of skill.parsedOpenAi.errors) {
			issues.push({
				code: "INVALID_OPENAI_YAML",
				severity: "error",
				skill: skill.slug,
				file: openAiFile,
				message: err,
			});
		}

		const iconFields = [
			["interface.icon_small", skill.parsedOpenAi.data?.interface?.icon_small],
			["interface.icon_large", skill.parsedOpenAi.data?.interface?.icon_large],
		] as const;

		for (const [fieldName, iconValue] of iconFields) {
			if (!iconValue) {
				continue;
			}
			const resolved = resolveInsideSkill("SKILL.md", iconValue);
			if (!resolved) {
				issues.push({
					code: "INVALID_ICON_PATH",
					severity: "error",
					skill: skill.slug,
					file: openAiFile,
					message: `${fieldName} ("${iconValue}") must stay within skills/${skill.slug}`,
				});
				continue;
			}

			if (!existsSync(join(skill.dirPath, resolved))) {
				issues.push({
					code: "MISSING_ICON_ASSET",
					severity: "error",
					skill: skill.slug,
					file: openAiFile,
					message: `${fieldName} points to "${iconValue}", which does not exist`,
				});
			}
		}
	}

	if (skill.parsedSkill?.frontmatter) {
		const drift = evaluateCodexPolicy(skill);
		if (drift.status !== "in-sync") {
			issues.push({
				code: "CODEX_POLICY_DRIFT",
				severity: "error",
				skill: skill.slug,
				file: drift.file,
				message: `${drift.message}. Run "bun run skills:sync-policy" to sync.`,
			});
		}
	}
}

function validateMarkdownLinks(
	skill: LoadedSkillDirectory,
	issues: ValidationIssue[]
): void {
	const headingsByFile = new Map<string, Set<string>>();
	for (const mdFile of skill.markdownFiles) {
		headingsByFile.set(
			mdFile.relativePath,
			new Set(mdFile.headings.map((h) => h.slug))
		);
	}

	for (const mdFile of skill.markdownFiles) {
		validateSingleMarkdownFileLinks(skill, mdFile, headingsByFile, issues);
	}
}

function validateSingleMarkdownFileLinks(
	skill: LoadedSkillDirectory,
	mdFile: LoadedMarkdownFile,
	headingsByFile: Map<string, Set<string>>,
	issues: ValidationIssue[]
): void {
	const repoFile = `skills/${skill.slug}/${mdFile.relativePath}`;

	for (const link of mdFile.relativeLinks) {
		const targetPath = link.target
			? resolveInsideSkill(mdFile.relativePath, link.target)
			: mdFile.relativePath;

		if (!targetPath) {
			issues.push({
				code: "ESCAPED_RELATIVE_LINK",
				severity: "error",
				skill: skill.slug,
				file: repoFile,
				line: link.line,
				message: `Relative link "${link.href}" escapes skills/${skill.slug}`,
			});
			continue;
		}

		const fullTargetPath = join(skill.dirPath, targetPath);
		if (!existsSync(fullTargetPath)) {
			issues.push({
				code: "BROKEN_RELATIVE_LINK",
				severity: "error",
				skill: skill.slug,
				file: repoFile,
				line: link.line,
				message: `Relative link "${link.href}" points to missing path "${targetPath}"`,
			});
			continue;
		}

		if (link.anchor && targetPath.endsWith(".md")) {
			const anchors = headingsByFile.get(targetPath);
			if (anchors && !anchors.has(link.anchor)) {
				issues.push({
					code: "BROKEN_LINK_ANCHOR",
					severity: "error",
					skill: skill.slug,
					file: repoFile,
					line: link.line,
					message: `Link "${link.href}" references missing heading anchor "#${link.anchor}" in ${targetPath}`,
				});
			}
		}
	}
}

export function validateSkill(
	skill: LoadedSkillDirectory,
	options: ValidateSkillOptions = {}
): ValidationIssue[] {
	const issues: ValidationIssue[] = [];
	validateSkillNaming(skill, issues, options.requirePfPrefix ?? true);
	validateOpenAiConfig(skill, issues);
	validateMarkdownLinks(skill, issues);
	return issues;
}

export function validateReadmeDrift(
	readmePath: string,
	skillSlugs: string[]
): ValidationIssue[] {
	const issues: ValidationIssue[] = [];
	if (!existsSync(readmePath)) {
		issues.push({
			code: "MISSING_README",
			severity: "error",
			skill: null,
			file: "README.md",
			message: `Root README.md not found at "${readmePath}"`,
		});
		return issues;
	}

	const readmeText = readFileSync(readmePath, "utf8");
	const skillSet = new Set(skillSlugs);
	const listedInReadme = new Set<string>();

	for (const match of readmeText.matchAll(README_SKILL_LINK_REGEX)) {
		const [, slug] = match;
		if (slug) {
			listedInReadme.add(slug);
		}
	}

	for (const slug of skillSlugs) {
		if (!listedInReadme.has(slug)) {
			issues.push({
				code: "README_MISSING_SKILL",
				severity: "error",
				skill: slug,
				file: "README.md",
				message: `README.md does not link to "./skills/${slug}/SKILL.md"`,
			});
		}
	}

	for (const slug of listedInReadme) {
		if (!skillSet.has(slug)) {
			issues.push({
				code: "README_STALE_SKILL",
				severity: "error",
				skill: slug,
				file: "README.md",
				message: `README.md links to "./skills/${slug}/SKILL.md", but skills/${slug} does not exist`,
			});
		}
	}

	return issues;
}

export function validateAllSkills(
	options: ValidateSkillsOptions = {}
): ValidationReport {
	const { repoRoot, skills } = loadAllSkills(options);
	const issues: ValidationIssue[] = [];

	const requirePfPrefix = options.requirePfPrefix ?? true;
	for (const skill of skills) {
		issues.push(...validateSkill(skill, { requirePfPrefix }));
	}

	const shouldCheckReadme = options.checkReadme ?? true;
	if (shouldCheckReadme) {
		const readmePath = options.readmePath ?? join(repoRoot, "README.md");
		issues.push(
			...validateReadmeDrift(
				readmePath,
				skills.map((skill) => skill.slug)
			)
		);
	}

	const errors = issues.filter((issue) => issue.severity === "error");
	const warnings = issues.filter((issue) => issue.severity === "warning");

	return {
		skillCount: skills.length,
		issues,
		errors,
		warnings,
		ok: errors.length === 0,
	};
}
