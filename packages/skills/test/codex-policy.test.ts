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

import {
	MANAGED_POLICY_HEADER,
	syncAllCodexPolicies,
} from "../src/codex-policy";

const tempDirs: string[] = [];

function createTempSkillsRoot(): { root: string; skillsDir: string } {
	const root = mkdtempSync(join(tmpdir(), "pf-skills-policy-"));
	tempDirs.push(root);
	const skillsDir = join(root, "skills");
	mkdirSync(skillsDir, { recursive: true });
	return { root, skillsDir };
}

function writeSkill(
	skillsDir: string,
	slug: string,
	skillMd: string,
	openAiYaml?: string
): void {
	const dir = join(skillsDir, slug);
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, "SKILL.md"), skillMd, "utf8");
	if (openAiYaml !== undefined) {
		mkdirSync(join(dir, "agents"), { recursive: true });
		writeFileSync(join(dir, "agents", "openai.yaml"), openAiYaml, "utf8");
	}
}

afterEach(() => {
	while (tempDirs.length > 0) {
		const dir = tempDirs.pop();
		if (dir) {
			rmSync(dir, { recursive: true, force: true });
		}
	}
});

describe("codex-policy sync", () => {
	test("creates agents/openai.yaml when disable-model-invocation is true and file is missing", () => {
		const { skillsDir } = createTempSkillsRoot();
		writeSkill(
			skillsDir,
			"explicit-skill",
			"---\nname: explicit-skill\ndescription: Explicit only\ndisable-model-invocation: true\n---\nBody\n"
		);

		const checkResults = syncAllCodexPolicies({ skillsDir, write: false });
		expect(checkResults[0]?.action).toBe("created");
		expect(checkResults[0]?.drift.status).toBe("missing-file");

		const writeResults = syncAllCodexPolicies({ skillsDir, write: true });
		expect(writeResults[0]?.action).toBe("created");

		const written = readFileSync(
			join(skillsDir, "explicit-skill", "agents", "openai.yaml"),
			"utf8"
		);
		expect(written).toContain(`# ${MANAGED_POLICY_HEADER}`);
		expect(written).toContain("allow_implicit_invocation: false");

		const secondRun = syncAllCodexPolicies({ skillsDir, write: true });
		expect(secondRun[0]?.action).toBe("unchanged");
	});

	test("preserves interface fields and hand-written comments when updating policy", () => {
		const { skillsDir } = createTempSkillsRoot();
		const originalYaml = [
			"# 界面展示配置",
			"interface:",
			"  # 保留中文注释",
			'  display_name: "测试技能"',
			'  short_description: "简短说明"',
			"",
		].join("\n");

		writeSkill(
			skillsDir,
			"commented-skill",
			"---\nname: commented-skill\ndescription: Commented skill\ndisable-model-invocation: true\n---\nBody\n",
			originalYaml
		);

		const results = syncAllCodexPolicies({ skillsDir, write: true });
		expect(results[0]?.action).toBe("updated");

		const updated = readFileSync(
			join(skillsDir, "commented-skill", "agents", "openai.yaml"),
			"utf8"
		);
		expect(updated).toContain("# 界面展示配置");
		expect(updated).toContain("# 保留中文注释");
		expect(updated).toContain('display_name: "测试技能"');
		expect(updated).toContain("allow_implicit_invocation: false");
	});

	test("removes stale allow_implicit_invocation while preserving interface or deleting empty file", () => {
		const { skillsDir } = createTempSkillsRoot();
		writeSkill(
			skillsDir,
			"policy-only",
			"---\nname: policy-only\ndescription: Now implicit\n---\nBody\n",
			"policy:\n  allow_implicit_invocation: false\n"
		);
		writeSkill(
			skillsDir,
			"with-interface",
			"---\nname: with-interface\ndescription: Now implicit\n---\nBody\n",
			'interface:\n  display_name: "Keep Me"\npolicy:\n  allow_implicit_invocation: false\n'
		);

		const results = syncAllCodexPolicies({ skillsDir, write: true });
		const bySkill = new Map(results.map((r) => [r.skill, r]));

		expect(bySkill.get("policy-only")?.action).toBe("deleted");
		expect(
			existsSync(join(skillsDir, "policy-only", "agents", "openai.yaml"))
		).toBe(false);

		expect(bySkill.get("with-interface")?.action).toBe("updated");
		const keptYaml = readFileSync(
			join(skillsDir, "with-interface", "agents", "openai.yaml"),
			"utf8"
		);
		expect(keptYaml).toContain('display_name: "Keep Me"');
		expect(keptYaml).not.toContain("allow_implicit_invocation");
	});

	test("normalizes legacy pstack headers only when --normalize-headers is enabled", () => {
		const { skillsDir } = createTempSkillsRoot();
		const legacyYaml = [
			"# Written by mirror-assets/codex-policy.py from disable-model-invocation in SKILL.md. Do not edit.",
			"policy:",
			"  allow_implicit_invocation: false",
			"",
		].join("\n");

		writeSkill(
			skillsDir,
			"legacy-skill",
			"---\nname: legacy-skill\ndescription: Legacy\ndisable-model-invocation: true\n---\nBody\n",
			legacyYaml
		);

		const defaultRun = syncAllCodexPolicies({ skillsDir, write: true });
		expect(defaultRun[0]?.action).toBe("unchanged");

		const normalizedRun = syncAllCodexPolicies({
			skillsDir,
			write: true,
			normalizeHeaders: true,
		});
		expect(normalizedRun[0]?.action).toBe("updated");
		expect(normalizedRun[0]?.headerNormalized).toBe(true);

		const updated = readFileSync(
			join(skillsDir, "legacy-skill", "agents", "openai.yaml"),
			"utf8"
		);
		expect(updated).toBe(
			`# ${MANAGED_POLICY_HEADER}\npolicy:\n  allow_implicit_invocation: false\n`
		);
	});
});
