import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseDocument } from "yaml";

import {
	type LoadedSkillDirectory,
	type LoadSkillsOptions,
	loadAllSkills,
} from "./loader";
import type { PolicyDrift } from "./schema";

export const MANAGED_POLICY_HEADER =
	"Managed by @pf-skills/skills (codex-policy) from disable-model-invocation in SKILL.md.";

const LEGACY_POLICY_HEADER_REGEX =
	/^#\s*Written by mirror-assets\/codex-policy\.py[^\r\n]*$/m;
const TRAILING_NEWLINES_REGEX = /\r?\n+$/;

export interface SyncCodexPolicyOptions {
	normalizeHeaders?: boolean;
	write?: boolean;
}

export interface PolicySyncResult {
	action: "unchanged" | "created" | "updated" | "deleted";
	drift: PolicyDrift;
	file: string;
	headerNormalized: boolean;
	skill: string;
}

export function hasLegacyPolicyHeader(rawYaml: string | null): boolean {
	if (!rawYaml) {
		return false;
	}
	return LEGACY_POLICY_HEADER_REGEX.test(rawYaml);
}

export function evaluateCodexPolicy(skill: LoadedSkillDirectory): PolicyDrift {
	const file = `skills/${skill.slug}/agents/openai.yaml`;
	const disableModelInvocation =
		skill.parsedSkill?.frontmatter?.["disable-model-invocation"] ?? false;
	const expectedAllowImplicitInvocation = disableModelInvocation ? false : null;
	const actualAllowImplicitInvocation =
		skill.parsedOpenAi?.data?.policy?.allow_implicit_invocation ?? null;
	const legacyHeader = hasLegacyPolicyHeader(skill.openAiYamlRaw);

	if (disableModelInvocation) {
		if (!skill.hasOpenAiYaml) {
			return {
				skill: skill.slug,
				file,
				status: "missing-file",
				disableModelInvocation,
				expectedAllowImplicitInvocation,
				actualAllowImplicitInvocation,
				hasLegacyHeader: false,
				message:
					"SKILL.md sets disable-model-invocation: true, but agents/openai.yaml is missing",
			};
		}

		if (actualAllowImplicitInvocation !== false) {
			return {
				skill: skill.slug,
				file,
				status: "mismatch",
				disableModelInvocation,
				expectedAllowImplicitInvocation,
				actualAllowImplicitInvocation,
				hasLegacyHeader: legacyHeader,
				message:
					"SKILL.md sets disable-model-invocation: true, so agents/openai.yaml must set policy.allow_implicit_invocation: false",
			};
		}

		return {
			skill: skill.slug,
			file,
			status: "in-sync",
			disableModelInvocation,
			expectedAllowImplicitInvocation,
			actualAllowImplicitInvocation,
			hasLegacyHeader: legacyHeader,
			message: "Codex invocation policy is in sync with SKILL.md",
		};
	}

	if (actualAllowImplicitInvocation === false) {
		return {
			skill: skill.slug,
			file,
			status: "unexpected-disable",
			disableModelInvocation,
			expectedAllowImplicitInvocation,
			actualAllowImplicitInvocation,
			hasLegacyHeader: legacyHeader,
			message:
				"agents/openai.yaml sets policy.allow_implicit_invocation: false, but SKILL.md does not set disable-model-invocation: true",
		};
	}

	return {
		skill: skill.slug,
		file,
		status: "in-sync",
		disableModelInvocation,
		expectedAllowImplicitInvocation,
		actualAllowImplicitInvocation,
		hasLegacyHeader: legacyHeader,
		message: "Codex invocation policy is in sync with SKILL.md",
	};
}

function replaceLegacyHeader(rawYaml: string): string {
	return rawYaml.replace(
		LEGACY_POLICY_HEADER_REGEX,
		`# ${MANAGED_POLICY_HEADER}`
	);
}

function renderManagedDisablePolicyFile(): string {
	return `# ${MANAGED_POLICY_HEADER}\npolicy:\n  allow_implicit_invocation: false\n`;
}

function renderUpdatedOpenAiYaml(
	rawYaml: string,
	disableModelInvocation: boolean,
	normalizeHeaders: boolean
): { nextContent: string | null; headerNormalized: boolean } {
	const hadLegacyHeader = hasLegacyPolicyHeader(rawYaml);
	const sourceYaml =
		normalizeHeaders && hadLegacyHeader
			? replaceLegacyHeader(rawYaml)
			: rawYaml;
	const doc = parseDocument(sourceYaml);

	if (disableModelInvocation) {
		doc.setIn(["policy", "allow_implicit_invocation"], false);
	} else {
		doc.deleteIn(["policy", "allow_implicit_invocation"]);
		const remainingPolicy = doc.get("policy", true);
		if (
			remainingPolicy &&
			typeof remainingPolicy === "object" &&
			"items" in remainingPolicy &&
			Array.isArray(remainingPolicy.items) &&
			remainingPolicy.items.length === 0
		) {
			doc.delete("policy");
		}
	}

	const serializedObj = doc.toJS();
	const isEmptyObject =
		serializedObj === null ||
		serializedObj === undefined ||
		(typeof serializedObj === "object" &&
			!Array.isArray(serializedObj) &&
			Object.keys(serializedObj as Record<string, unknown>).length === 0);

	if (!disableModelInvocation && isEmptyObject) {
		return {
			nextContent: null,
			headerNormalized: normalizeHeaders && hadLegacyHeader,
		};
	}

	const rendered = `${doc.toString().replace(TRAILING_NEWLINES_REGEX, "")}\n`;
	return {
		nextContent: rendered,
		headerNormalized: normalizeHeaders && hadLegacyHeader,
	};
}

export function syncCodexPolicyForSkill(
	skill: LoadedSkillDirectory,
	options: SyncCodexPolicyOptions = {}
): PolicySyncResult {
	const write = options.write ?? false;
	const normalizeHeaders = options.normalizeHeaders ?? false;
	const drift = evaluateCodexPolicy(skill);

	if (drift.status === "in-sync") {
		if (normalizeHeaders && drift.hasLegacyHeader && skill.openAiYamlRaw) {
			const nextContent = replaceLegacyHeader(skill.openAiYamlRaw);
			if (write && nextContent !== skill.openAiYamlRaw) {
				writeFileSync(skill.openAiYamlPath, nextContent, "utf8");
			}
			return {
				skill: skill.slug,
				file: drift.file,
				action: "updated",
				drift,
				headerNormalized: true,
			};
		}

		return {
			skill: skill.slug,
			file: drift.file,
			action: "unchanged",
			drift,
			headerNormalized: false,
		};
	}

	if (drift.status === "missing-file") {
		const nextContent = renderManagedDisablePolicyFile();
		if (write) {
			mkdirSync(dirname(skill.openAiYamlPath), { recursive: true });
			writeFileSync(skill.openAiYamlPath, nextContent, "utf8");
		}
		return {
			skill: skill.slug,
			file: drift.file,
			action: "created",
			drift,
			headerNormalized: false,
		};
	}

	const rawYaml = skill.openAiYamlRaw ?? "";
	const { nextContent, headerNormalized } = renderUpdatedOpenAiYaml(
		rawYaml,
		drift.disableModelInvocation,
		normalizeHeaders
	);

	if (nextContent === null) {
		if (write && existsSync(skill.openAiYamlPath)) {
			rmSync(skill.openAiYamlPath);
		}
		return {
			skill: skill.slug,
			file: drift.file,
			action: "deleted",
			drift,
			headerNormalized,
		};
	}

	if (write) {
		mkdirSync(dirname(skill.openAiYamlPath), { recursive: true });
		writeFileSync(skill.openAiYamlPath, nextContent, "utf8");
	}

	return {
		skill: skill.slug,
		file: drift.file,
		action: "updated",
		drift,
		headerNormalized,
	};
}

export function syncAllCodexPolicies(
	options: LoadSkillsOptions & SyncCodexPolicyOptions = {}
): PolicySyncResult[] {
	const { skills } = loadAllSkills(options);
	const results: PolicySyncResult[] = [];

	for (const skill of skills) {
		if (!skill.parsedSkill?.frontmatter) {
			continue;
		}
		results.push(syncCodexPolicyForSkill(skill, options));
	}

	return results;
}
