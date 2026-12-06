import {
	CATALOG_SCHEMA_VERSION,
	type SkillCatalog,
	type SkillFilter,
	type SkillRecord,
	type SkillSummary,
} from "./schema";

export function toSkillSummary(record: SkillRecord): SkillSummary {
	return {
		slug: record.slug,
		name: record.name,
		displayName: record.displayName,
		description: record.description,
		shortDescription: record.shortDescription,
		namespace: record.namespace,
		invocationMode: record.invocationMode,
		disableModelInvocation: record.disableModelInvocation,
		allowImplicitInvocation: record.allowImplicitInvocation,
		argumentHint: record.argumentHint,
		defaultPrompt: record.defaultPrompt,
		brandColor: record.brandColor,
		iconSmall: record.iconSmall,
		iconLarge: record.iconLarge,
		installCommand: record.installCommand,
		hasReferences: record.hasReferences,
		hasAssets: record.hasAssets,
		fileCount: record.fileCount,
		contentHash: record.contentHash,
	};
}

export function createSkillCatalog(skills: SkillRecord[]): SkillCatalog {
	const sorted = [...skills].sort((left, right) =>
		left.slug.localeCompare(right.slug)
	);

	return {
		schemaVersion: CATALOG_SCHEMA_VERSION,
		skills: sorted,
	};
}

export function findSkillBySlug(
	catalog: SkillCatalog,
	slug: string
): SkillRecord | undefined {
	return catalog.skills.find((skill) => skill.slug === slug);
}

export function filterSkillSummaries(
	catalog: SkillCatalog,
	filter: SkillFilter = {}
): SkillSummary[] {
	const normalizedQuery = filter.query?.trim().toLowerCase() ?? "";

	const matched: SkillSummary[] = [];
	for (const skill of catalog.skills) {
		if (filter.namespace && skill.namespace !== filter.namespace) {
			continue;
		}
		if (
			filter.invocationMode &&
			skill.invocationMode !== filter.invocationMode
		) {
			continue;
		}
		if (normalizedQuery.length > 0) {
			const haystack = [
				skill.slug,
				skill.name,
				skill.displayName,
				skill.description,
				skill.shortDescription,
				skill.defaultPrompt ?? "",
			]
				.join("\n")
				.toLowerCase();

			if (!haystack.includes(normalizedQuery)) {
				continue;
			}
		}

		matched.push(toSkillSummary(skill));
	}

	return matched;
}
