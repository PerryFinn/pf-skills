import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { filterSkillSummaries, findSkillBySlug } from "../src/catalog-query";
import {
	buildCatalogFromDisk,
	generateCatalogArtifacts,
} from "../src/generate-catalog";
import { resolveRepoRoot } from "../src/loader";

const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	tempDirs.push(dir);
	return dir;
}

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop();
		if (dir) {
			rmSync(dir, { recursive: true, force: true });
		}
	}
});

describe("skill catalog", () => {
	test("builds deterministic catalog artifacts and supports filtering/search", () => {
		const repoRoot = resolveRepoRoot();
		const outDir = createTempDir("pf-skills-catalog-");

		const first = generateCatalogArtifacts({ repoRoot, outDir });
		expect(first.catalog.skills.length).toBeGreaterThanOrEqual(14);
		expect(first.writtenFiles.sort()).toEqual([
			"catalog.d.ts",
			"catalog.js",
			"catalog.json",
		]);

		const jsonText = readFileSync(join(outDir, "catalog.json"), "utf8");
		expect(jsonText).not.toContain(repoRoot);

		const checkResult = generateCatalogArtifacts({
			repoRoot,
			outDir,
			check: true,
		});
		expect(checkResult.driftedFiles).toEqual([]);

		const catalog = buildCatalogFromDisk({ repoRoot });
		const pfCap = findSkillBySlug(catalog, "pf-cap");
		expect(pfCap?.hasReferences).toBe(true);
		expect(pfCap?.hasAssets).toBe(true);

		const explicitOnly = filterSkillSummaries(catalog, {
			invocationMode: "explicit-only",
		});
		expect(explicitOnly.length).toBeGreaterThan(0);
		expect(
			explicitOnly.every((item) => item.invocationMode === "explicit-only")
		).toBe(true);

		const migrationHits = filterSkillSummaries(catalog, {
			query: "PostgreSQL",
		});
		expect(
			migrationHits.some((item) => item.slug === "pf-database-architect")
		).toBe(true);
	});
});
