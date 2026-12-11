import { afterEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { type CliRunOptions, runCli } from "../src/cli";
import { resolveRepoRoot } from "../src/loader";

const ANSI_ESCAPE = "\u001b[";
const tempDirs: string[] = [];

interface CapturedRun {
	exitCode: number;
	stderr: string;
	stdout: string;
}

function invokeCli(
	argv: string[],
	options: Omit<CliRunOptions, "stdout" | "stderr"> & {
		stderrIsTty?: boolean;
		stdoutIsTty?: boolean;
	} = {}
): CapturedRun {
	const stdoutChunks: string[] = [];
	const stderrChunks: string[] = [];
	const { stdoutIsTty, stderrIsTty, ...rest } = options;

	const exitCode = runCli(argv, {
		...rest,
		stdout: {
			isTTY: stdoutIsTty,
			write: (chunk: string) => {
				stdoutChunks.push(chunk);
			},
		},
		stderr: {
			isTTY: stderrIsTty,
			write: (chunk: string) => {
				stderrChunks.push(chunk);
			},
		},
	});

	return {
		exitCode,
		stdout: stdoutChunks.join(""),
		stderr: stderrChunks.join(""),
	};
}

function createFixtureRepo(): string {
	const root = mkdtempSync(join(tmpdir(), "pf-skills-cli-"));
	tempDirs.push(root);
	mkdirSync(join(root, "skills"), { recursive: true });
	writeFileSync(join(root, "package.json"), '{"name":"fixture"}\n', "utf8");
	return root;
}

function writeSkillFixture(
	repoRoot: string,
	slug: string,
	skillMd: string,
	openAiYaml?: string
): void {
	const dir = join(repoRoot, "skills", slug);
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

describe("skills cli help and argument validation", () => {
	test("prints global and per-command help with exit code 0", () => {
		for (const argv of [[], ["--help"], ["-h"]]) {
			const result = invokeCli(argv, { color: false });
			expect(result.exitCode).toBe(0);
			expect(result.stderr).toBe("");
			expect(result.stdout).toContain("@pf-skills/skills CLI");
			expect(result.stdout).toContain("bun run skills:check");
		}

		for (const [command, flag] of [
			["check", "--skip-docs"],
			["sync-policy", "--normalize-headers"],
			["generate", "--check"],
			["generate-docs", "--check"],
		] as const) {
			const result = invokeCli([command, "--help"], { color: false });
			expect(result.exitCode).toBe(0);
			expect(result.stderr).toBe("");
			expect(result.stdout).toContain(`Command: ${command}`);
			expect(result.stdout).toContain(flag);
		}
	});

	test("rejects unknown commands, unknown flags, unexpected args, and conflicting flags", () => {
		const unknownCommand = invokeCli(["bogus"], { color: false });
		expect(unknownCommand.exitCode).toBe(1);
		expect(unknownCommand.stdout).toBe("");
		expect(unknownCommand.stderr).toContain('Unknown command "bogus"');

		const unknownFlag = invokeCli(["check", "--unknown-flag"], {
			color: false,
		});
		expect(unknownFlag.exitCode).toBe(1);
		expect(unknownFlag.stdout).toBe("");
		expect(unknownFlag.stderr).toContain("--unknown-flag");

		const extraArg = invokeCli(["generate", "extra-pos"], { color: false });
		expect(extraArg.exitCode).toBe(1);
		expect(extraArg.stderr).toContain("extra-pos");

		const conflictFlags = invokeCli(["sync-policy", "--check", "--write"], {
			color: false,
		});
		expect(conflictFlags.exitCode).toBe(1);
		expect(conflictFlags.stderr).toContain(
			'Cannot combine "--check" and "--write"'
		);
	});
});

describe("skills cli real repository checks", () => {
	test("passes check, sync-policy --check, generate --check, and generate-docs --check", () => {
		const repoRoot = resolveRepoRoot();

		const checkResult = invokeCli(["check"], { repoRoot, color: false });
		expect(checkResult.exitCode).toBe(0);
		expect(checkResult.stderr).toBe("");
		expect(checkResult.stdout).toContain("Skills Check Summary");
		expect(checkResult.stdout).toContain("PASS  Skills");
		expect(checkResult.stdout).toContain("PASS  Fumadocs docs");
		expect(checkResult.stdout).toContain("Result: PASS");

		for (const argv of [
			["sync-policy", "--check"],
			["generate", "--check"],
			["generate-docs", "--check"],
		]) {
			const res = invokeCli(argv, { repoRoot, color: false });
			expect(res.exitCode).toBe(0);
			expect(res.stderr).toBe("");
			expect(res.stdout).toContain("PASS");
		}
	});
});

describe("skills cli fixture diagnostics and workflows", () => {
	test("reports grouped errors and remediation hints for link, policy, and README issues", () => {
		const repoRoot = createFixtureRepo();
		writeSkillFixture(
			repoRoot,
			"pf-demo",
			[
				"---",
				"name: pf-demo",
				"description: Demo fixture skill",
				"disable-model-invocation: true",
				"---",
				"",
				"# Demo",
				"",
				"[missing](references/missing.md)",
			].join("\n")
		);
		writeFileSync(join(repoRoot, "README.md"), "# Fixture Repo\n", "utf8");

		const result = invokeCli(["check"], { repoRoot, color: false });
		expect(result.exitCode).toBe(1);
		expect(result.stdout).toBe("");
		expect(result.stderr).toContain("FAIL  Skills");
		expect(result.stderr).toContain("FAIL  Codex policy");
		expect(result.stderr).toContain("FAIL  README sync");
		expect(result.stderr).toContain("SKIP  Fumadocs docs");
		expect(result.stderr).toContain("BROKEN_RELATIVE_LINK");
		expect(result.stderr).toContain(":9");
		expect(result.stderr).toContain("CODEX_POLICY_DRIFT");
		expect(result.stderr).toContain("README_MISSING_SKILL");
		expect(result.stderr).toContain("bun run skills:sync-policy");
		expect(result.stderr).toContain("Result: FAIL");
	});

	test("reports Fumadocs drift and stale pages and cleans them on generate-docs", () => {
		const repoRoot = createFixtureRepo();
		writeSkillFixture(
			repoRoot,
			"pf-clean",
			"---\nname: pf-clean\ndescription: Clean fixture skill\n---\n\n# Clean\n\nReady.\n"
		);
		writeFileSync(
			join(repoRoot, "README.md"),
			"- [pf-clean](./skills/pf-clean/SKILL.md)\n",
			"utf8"
		);

		const docsDir = join(
			repoRoot,
			"apps",
			"fumadocs",
			"content",
			"docs",
			"skills"
		);
		mkdirSync(docsDir, { recursive: true });
		writeFileSync(
			join(docsDir, "pf-stale.mdx"),
			[
				"---",
				'title: "Stale"',
				'description: "Stale"',
				"---",
				"",
				"{/* Generated from skills/pf-stale/SKILL.md by @pf-skills/skills. Do not edit manually. */}",
				"",
				"Old content",
			].join("\n"),
			"utf8"
		);

		const checkDrifted = invokeCli(["check"], { repoRoot, color: false });
		expect(checkDrifted.exitCode).toBe(1);
		expect(checkDrifted.stderr).toContain("FAIL  Fumadocs docs");
		expect(checkDrifted.stderr).toContain("FUMADOCS_DRIFT");
		expect(checkDrifted.stderr).toContain("FUMADOCS_STALE");
		expect(checkDrifted.stderr).toContain("bun run skills:docs");

		const docsWrite = invokeCli(["generate-docs"], { repoRoot, color: false });
		expect(docsWrite.exitCode).toBe(0);
		expect(docsWrite.stdout).toContain("[WRITTEN]");
		expect(docsWrite.stdout).toContain("[DELETED]");

		const checkAfterSync = invokeCli(["check"], { repoRoot, color: false });
		expect(checkAfterSync.exitCode).toBe(0);
		expect(checkAfterSync.stdout).toContain("PASS  Fumadocs docs");
	});

	test("surfaces both policy drift and legacy header normalization reasons when both occur", () => {
		const repoRoot = createFixtureRepo();
		writeSkillFixture(
			repoRoot,
			"pf-both",
			"---\nname: pf-both\ndescription: Needs policy update and header cleanup\ndisable-model-invocation: true\n---\nBody\n",
			"# Written by mirror-assets/codex-policy.py from SKILL.md\npolicy:\n  allow_implicit_invocation: true\n"
		);

		const checkRes = invokeCli(
			["sync-policy", "--check", "--normalize-headers"],
			{ repoRoot, color: false }
		);
		expect(checkRes.exitCode).toBe(1);
		expect(checkRes.stderr).toContain("allow_implicit_invocation");
		expect(checkRes.stderr).toContain("legacy header requires normalization");
		expect(checkRes.stderr).toContain("--normalize-headers");
	});

	test("handles sync-policy and generate write/check cycles", () => {
		const repoRoot = createFixtureRepo();
		writeSkillFixture(
			repoRoot,
			"pf-create",
			"---\nname: pf-create\ndescription: Needs policy file\ndisable-model-invocation: true\n---\nBody\n"
		);
		writeSkillFixture(
			repoRoot,
			"pf-delete",
			"---\nname: pf-delete\ndescription: Stale policy file\n---\nBody\n",
			"policy:\n  allow_implicit_invocation: false\n"
		);

		const policyCheck = invokeCli(["sync-policy", "--check"], {
			repoRoot,
			color: false,
		});
		expect(policyCheck.exitCode).toBe(1);
		expect(policyCheck.stderr).toContain("[DRIFT]");

		const policyWrite = invokeCli(["sync-policy", "--write"], {
			repoRoot,
			color: false,
		});
		expect(policyWrite.exitCode).toBe(0);
		expect(policyWrite.stdout).toContain("[CREATED]");
		expect(policyWrite.stdout).toContain("[DELETED]");

		const catalogCheck = invokeCli(["generate", "--check"], {
			repoRoot,
			color: false,
		});
		expect(catalogCheck.exitCode).toBe(1);
		expect(catalogCheck.stderr).toContain("[DRIFT]");

		const catalogWrite = invokeCli(["generate"], { repoRoot, color: false });
		expect(catalogWrite.exitCode).toBe(0);
		expect(catalogWrite.stdout).toContain("[WRITTEN]");

		const catalogRecheck = invokeCli(["generate", "--check"], {
			repoRoot,
			color: false,
		});
		expect(catalogRecheck.exitCode).toBe(0);
		expect(catalogRecheck.stdout).toContain("PASS");
	});
});

describe("skills cli color handling and subprocess entrypoint", () => {
	test("respects NO_COLOR, FORCE_COLOR, and TTY detection", () => {
		const repoRoot = resolveRepoRoot();

		const noColor = invokeCli(["check"], {
			repoRoot,
			stdoutIsTty: true,
			env: { NO_COLOR: "1", FORCE_COLOR: "1" },
		});
		expect(noColor.stdout).not.toContain(ANSI_ESCAPE);

		const piped = invokeCli(["check"], {
			repoRoot,
			stdoutIsTty: false,
			env: {},
		});
		expect(piped.stdout).not.toContain(ANSI_ESCAPE);

		const tty = invokeCli(["check"], {
			repoRoot,
			stdoutIsTty: true,
			env: {},
		});
		expect(tty.stdout).toContain(ANSI_ESCAPE);

		const forced = invokeCli(["check"], {
			repoRoot,
			stdoutIsTty: false,
			env: { FORCE_COLOR: "1" },
		});
		expect(forced.stdout).toContain(ANSI_ESCAPE);
	});

	test("executes cleanly as a subprocess via import.meta.main", () => {
		const repoRoot = resolveRepoRoot();
		const proc = spawnSync(
			process.execPath,
			["./packages/skills/src/cli.ts", "check"],
			{
				cwd: repoRoot,
				encoding: "utf8",
				env: { ...process.env, NO_COLOR: "1" },
			}
		);
		expect(proc.status).toBe(0);
		expect(proc.stderr).toBe("");
		expect(proc.stdout).toContain("Result: PASS");
		expect(proc.stdout).not.toContain(ANSI_ESCAPE);
	});
});
