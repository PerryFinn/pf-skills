import { z } from "zod";

export const CATALOG_SCHEMA_VERSION = 1 as const;
export const SKILL_NAME_MAX_LENGTH = 64;
export const SKILL_NAME_PREFIX = "pf-";
export const SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
export const REPO_SLUG = "PerryFinn/pf-skills";

export const skillFrontmatterSchema = z
	.object({
		name: z
			.string()
			.trim()
			.min(1, "Skill name is required")
			.max(
				SKILL_NAME_MAX_LENGTH,
				`Skill name must be at most ${SKILL_NAME_MAX_LENGTH} characters`
			)
			.regex(
				SKILL_NAME_PATTERN,
				"Skill name must be lowercase alphanumeric words separated by hyphens"
			),
		description: z.string().trim().min(1, "Skill description is required"),
		"disable-model-invocation": z.boolean().optional(),
		"argument-hint": z.string().trim().min(1).optional(),
		license: z.string().trim().min(1).optional(),
		compatibility: z.string().trim().min(1).optional(),
		"allowed-tools": z.union([z.string(), z.array(z.string())]).optional(),
		metadata: z.record(z.string(), z.unknown()).optional(),
	})
	.passthrough();

export const openAiInterfaceSchema = z
	.object({
		display_name: z.string().trim().min(1).optional(),
		short_description: z.string().trim().min(1).optional(),
		icon_small: z.string().trim().min(1).optional(),
		icon_large: z.string().trim().min(1).optional(),
		brand_color: z
			.string()
			.trim()
			.regex(HEX_COLOR_PATTERN, "brand_color must be a valid hex color")
			.optional(),
		default_prompt: z.string().trim().min(1).optional(),
	})
	.passthrough();

export const openAiPolicySchema = z
	.object({
		allow_implicit_invocation: z.boolean().optional(),
	})
	.passthrough();

export const openAiYamlSchema = z
	.object({
		interface: openAiInterfaceSchema.optional(),
		policy: openAiPolicySchema.optional(),
		dependencies: z.record(z.string(), z.unknown()).optional(),
	})
	.passthrough();

export const skillNamespaceSchema = z.enum(["pf", "general"]);

export const skillInvocationModeSchema = z.enum([
	"explicit-only",
	"model-or-explicit",
]);

export const skillFileKindSchema = z.enum([
	"skill",
	"openai-config",
	"reference",
	"asset",
	"extra",
]);

export const skillHeadingSchema = z.object({
	depth: z.number().int().min(1).max(6),
	text: z.string(),
	slug: z.string(),
});

export const skillFileEntrySchema = z.object({
	path: z.string(),
	kind: skillFileKindSchema,
	size: z.number().int().nonnegative(),
});

export const skillReferenceDocSchema = z.object({
	path: z.string(),
	slug: z.string(),
	title: z.string(),
	body: z.string(),
	headings: z.array(skillHeadingSchema),
});

export const skillSummarySchema = z.object({
	slug: z.string(),
	name: z.string(),
	displayName: z.string(),
	description: z.string(),
	shortDescription: z.string(),
	namespace: skillNamespaceSchema,
	invocationMode: skillInvocationModeSchema,
	disableModelInvocation: z.boolean(),
	allowImplicitInvocation: z.boolean(),
	argumentHint: z.string().nullable(),
	defaultPrompt: z.string().nullable(),
	brandColor: z.string().nullable(),
	iconSmall: z.string().nullable(),
	iconLarge: z.string().nullable(),
	installCommand: z.string(),
	hasReferences: z.boolean(),
	hasAssets: z.boolean(),
	fileCount: z.number().int().nonnegative(),
	contentHash: z.string(),
});

export const skillRecordSchema = skillSummarySchema.extend({
	body: z.string(),
	headings: z.array(skillHeadingSchema),
	references: z.array(skillReferenceDocSchema),
	files: z.array(skillFileEntrySchema),
});

export const skillCatalogSchema = z.object({
	schemaVersion: z.literal(CATALOG_SCHEMA_VERSION),
	skills: z.array(skillRecordSchema),
});

export const skillFilterSchema = z.object({
	query: z.string().trim().optional(),
	namespace: skillNamespaceSchema.optional(),
	invocationMode: skillInvocationModeSchema.optional(),
});

export const validationSeveritySchema = z.enum(["error", "warning"]);

export const validationIssueSchema = z.object({
	code: z.string(),
	severity: validationSeveritySchema,
	skill: z.string().nullable(),
	file: z.string(),
	line: z.number().int().positive().optional(),
	message: z.string(),
});

export const policyDriftStatusSchema = z.enum([
	"in-sync",
	"missing-file",
	"mismatch",
	"unexpected-disable",
]);

export const policyDriftSchema = z.object({
	skill: z.string(),
	file: z.string(),
	status: policyDriftStatusSchema,
	disableModelInvocation: z.boolean(),
	expectedAllowImplicitInvocation: z.boolean().nullable(),
	actualAllowImplicitInvocation: z.boolean().nullable(),
	hasLegacyHeader: z.boolean(),
	message: z.string(),
});

export type SkillFrontmatter = z.infer<typeof skillFrontmatterSchema>;
export type OpenAiInterface = z.infer<typeof openAiInterfaceSchema>;
export type OpenAiPolicy = z.infer<typeof openAiPolicySchema>;
export type OpenAiYaml = z.infer<typeof openAiYamlSchema>;
export type SkillNamespace = z.infer<typeof skillNamespaceSchema>;
export type SkillInvocationMode = z.infer<typeof skillInvocationModeSchema>;
export type SkillFileKind = z.infer<typeof skillFileKindSchema>;
export type SkillHeading = z.infer<typeof skillHeadingSchema>;
export type SkillFileEntry = z.infer<typeof skillFileEntrySchema>;
export type SkillReferenceDoc = z.infer<typeof skillReferenceDocSchema>;
export type SkillSummary = z.infer<typeof skillSummarySchema>;
export type SkillRecord = z.infer<typeof skillRecordSchema>;
export type SkillCatalog = z.infer<typeof skillCatalogSchema>;
export type SkillFilter = z.infer<typeof skillFilterSchema>;
export type ValidationSeverity = z.infer<typeof validationSeveritySchema>;
export type ValidationIssue = z.infer<typeof validationIssueSchema>;
export type PolicyDriftStatus = z.infer<typeof policyDriftStatusSchema>;
export type PolicyDrift = z.infer<typeof policyDriftSchema>;
