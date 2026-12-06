import { afterEach, describe, expect, test } from "bun:test";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { filterSkillSummaries, findSkillBySlug } from "../src/catalog-query";
import {
	buildCatalogFromDisk,
	generateCatalogArtifacts,
} from "../src/generate-catalog";
import { generateFumadocsSkillsDocs } from "../src/generate-fumadocs";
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

describe("catalog and fumadocs generators", () => {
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

	test("generates MDX-safe Fumadocs pages, detects drift, and cleans stale files", () => {
		const repoRoot = resolveRepoRoot();
		const outDir = createTempDir("pf-skills-fumadocs-");

		const staleFile = join(outDir, "stale-old-skill.mdx");
		const manualFile = join(outDir, "handwritten.mdx");
		writeFileSync(
			staleFile,
			"---\ntitle: Old\n---\n\n{/* Generated from skills/stale-old-skill/SKILL.md by @pf-skills/skills. Do not edit manually. */}\n",
			"utf8"
		);
		writeFileSync(manualFile, "# Handwritten\n", "utf8");

		const first = generateFumadocsSkillsDocs({ repoRoot, outDir });
		expect(first.skillCount).toBeGreaterThanOrEqual(14);
		expect(first.deletedFiles).toEqual(["stale-old-skill.mdx"]);
		expect(existsSync(staleFile)).toBe(false);
		expect(readFileSync(manualFile, "utf8")).toBe("# Handwritten\n");

		const pfCapMdx = readFileSync(join(outDir, "pf-cap.mdx"), "utf8");
		expect(pfCapMdx).toContain("[提交规范](#ref-commit-conventions)");
		expect(pfCapMdx).toContain(
			'<SkillReference id="ref-commit-conventions" sourcePath="references/commit-conventions.md"'
		);
		expect(pfCapMdx).toContain(
			"installCommand: npx skills add PerryFinn/pf-skills --skill pf-cap"
		);
		expect(pfCapMdx).toContain('brandColor: "#F03C2E"');
		expect(pfCapMdx).toContain("iconDataUri: data:image/svg+xml;base64,");
		expect(pfCapMdx).not.toContain("## 安装与元信息");

		const indexMdx = readFileSync(join(outDir, "index.mdx"), "utf8");
		expect(indexMdx).toContain(
			"[`pf-what-is-this`](/docs/skills/pf-what-is-this)"
		);

		const cleanCheck = generateFumadocsSkillsDocs({
			repoRoot,
			outDir,
			check: true,
		});
		expect(cleanCheck.driftedFiles).toEqual([]);
		expect(cleanCheck.staleFiles).toEqual([]);

		writeFileSync(join(outDir, "pf-bro.mdx"), "tampered", "utf8");
		const driftedCheck = generateFumadocsSkillsDocs({
			repoRoot,
			outDir,
			check: true,
		});
		expect(driftedCheck.driftedFiles).toEqual(["pf-bro.mdx"]);
	});

	test("renders autolinks and preserves the targets of nested reference links", () => {
		const repoRoot = createTempDir("pf-skills-links-");
		const skillDir = join(repoRoot, "skills/demo");
		const referenceDir = join(skillDir, "references/nested");
		const outDir = join(repoRoot, "docs");
		mkdirSync(referenceDir, { recursive: true });
		writeFileSync(
			join(skillDir, "SKILL.md"),
			'---\nname: demo\ndescription: "Demo <topic> with {var} | pipe"\n---\n# Demo\n\n## Usage\n\n<https://example.com/a_(b)>\n\n`<https://example.com>`\n\n[Guide](references/nested/guide.md)\n\n[Details](references/nested/guide.md#details)\n'
		);
		writeFileSync(
			join(referenceDir, "guide.md"),
			"# Guide\n\n## Details\n\n[Back to usage](../../SKILL.md#usage)\n\n[This section](#details)\n"
		);

		generateFumadocsSkillsDocs({ repoRoot, outDir });
		const indexMdx = readFileSync(join(outDir, "index.mdx"), "utf8");
		expect(indexMdx).toContain("Demo \\<topic\\> with \\{var\\} \\| pipe");
		const mdx = readFileSync(join(outDir, "demo.mdx"), "utf8");
		const sourceUrl =
			"https://github.com/PerryFinn/pf-skills/blob/main/skills/demo";
		expect(mdx).toContain(
			"[https://example.com/a_(b)](<https://example.com/a_(b)>)"
		);
		expect(mdx).toContain("`<https://example.com>`");
		expect(mdx).toContain("[Guide](#ref-nested-guide)");
		expect(mdx).toContain(
			`[Details](${sourceUrl}/references/nested/guide.md#details)`
		);
		expect(mdx).toContain(`[Back to usage](${sourceUrl}/SKILL.md#usage)`);
		expect(mdx).toContain(
			`[This section](${sourceUrl}/references/nested/guide.md#details)`
		);
	});
});
