import { afterEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { resolveRepoRoot } from "../src/loader";
import { validateAllSkills } from "../src/validator";

const tempDirs: string[] = [];

function createFixtureRepo(): string {
	const root = mkdtempSync(join(tmpdir(), "pf-skills-validate-"));
	tempDirs.push(root);
	mkdirSync(join(root, "skills"), { recursive: true });
	writeFileSync(join(root, "package.json"), '{"name":"fixture"}\n', "utf8");
	return root;
}

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop();
		if (dir) {
			rmSync(dir, { recursive: true, force: true });
		}
	}
});

describe("validator", () => {
	test("validates all skills and README in the real repository without errors", () => {
		const repoRoot = resolveRepoRoot();
		const report = validateAllSkills({ repoRoot });

		expect(report.skillCount).toBeGreaterThanOrEqual(14);
		expect(report.errors).toEqual([]);
		expect(report.ok).toBe(true);
	});

	test("detects missing pf- prefix, name mismatch, missing icon, broken links, policy drift, and README drift", () => {
		const root = createFixtureRepo();
		const skillDir = join(root, "skills", "bad-skill");
		mkdirSync(join(skillDir, "agents"), { recursive: true });
		mkdirSync(join(skillDir, "references"), { recursive: true });

		writeFileSync(
			join(skillDir, "references", "guide.md"),
			"# Guide\n\n## Valid Section\n",
			"utf8"
		);

		writeFileSync(
			join(skillDir, "SKILL.md"),
			[
				"---",
				"name: wrong-name",
				"description: Broken fixture",
				"disable-model-invocation: true",
				"---",
				"",
				"# Broken",
				"",
				"[missing](references/does-not-exist.md)",
				"[bad-anchor](references/guide.md#missing-anchor)",
				"[escape](../other/SKILL.md)",
			].join("\n"),
			"utf8"
		);

		writeFileSync(
			join(skillDir, "agents", "openai.yaml"),
			[
				"interface:",
				'  icon_small: "./assets/missing.svg"',
				"policy:",
				"  allow_implicit_invocation: true",
			].join("\n"),
			"utf8"
		);

		writeFileSync(
			join(root, "README.md"),
			"- [ghost](./skills/ghost-skill/SKILL.md)\n",
			"utf8"
		);

		const report = validateAllSkills({ repoRoot: root });
		const codes = new Set(report.errors.map((issue) => issue.code));

		expect(report.ok).toBe(false);
		expect(codes.has("MISSING_PF_PREFIX")).toBe(true);
		expect(codes.has("NAME_MISMATCH")).toBe(true);
		expect(codes.has("MISSING_ICON_ASSET")).toBe(true);
		expect(codes.has("CODEX_POLICY_DRIFT")).toBe(true);
		expect(codes.has("BROKEN_RELATIVE_LINK")).toBe(true);
		expect(codes.has("BROKEN_LINK_ANCHOR")).toBe(true);
		expect(codes.has("ESCAPED_RELATIVE_LINK")).toBe(true);
		expect(codes.has("README_MISSING_SKILL")).toBe(true);
		expect(codes.has("README_STALE_SKILL")).toBe(true);
	});
});
