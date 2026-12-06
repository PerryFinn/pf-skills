import { syncAllCodexPolicies } from "./codex-policy";
import { generateCatalogArtifacts } from "./generate-catalog";
import { generateFumadocsSkillsDocs } from "./generate-fumadocs";
import { validateAllSkills } from "./validator";

function writeOut(line: string): void {
	process.stdout.write(`${line}\n`);
}

function writeErr(line: string): void {
	process.stderr.write(`${line}\n`);
}

function printUsage(): void {
	writeOut(
		[
			"Usage: bun ./packages/skills/src/cli.ts <command> [flags]",
			"",
			"Commands:",
			"  check [--skip-docs] [--skip-readme]",
			"      Validate skills, Codex policy parity, README table, and Fumadocs skill docs drift.",
			"  sync-policy [--check | --write] [--normalize-headers]",
			"      Check or sync agents/openai.yaml policy.allow_implicit_invocation from SKILL.md.",
			"  generate [--check]",
			"      Generate or verify packages/skills/dist/catalog.{json,js,d.ts}.",
			"  generate-docs [--check]",
			"      Generate or verify apps/fumadocs/content/docs/skills/*.mdx.",
		].join("\n")
	);
}

function runCheckCommand(flags: Set<string>): number {
	const report = validateAllSkills({
		checkReadme: !flags.has("--skip-readme"),
	});

	for (const issue of report.issues) {
		const location = issue.line ? `${issue.file}:${issue.line}` : issue.file;
		const prefix = issue.severity === "error" ? "ERROR" : "WARN";
		writeErr(`[${prefix}] ${issue.code} (${location}): ${issue.message}`);
	}

	let failed = !report.ok;

	if (!flags.has("--skip-docs") && report.ok) {
		const docsResult = generateFumadocsSkillsDocs({ check: true });
		if (
			docsResult.driftedFiles.length > 0 ||
			docsResult.staleFiles.length > 0
		) {
			failed = true;
			for (const file of docsResult.driftedFiles) {
				writeErr(
					`[ERROR] FUMADOCS_DRIFT (apps/fumadocs/content/docs/skills/${file}): Generated doc is out of date`
				);
			}
			for (const file of docsResult.staleFiles) {
				writeErr(
					`[ERROR] FUMADOCS_STALE (apps/fumadocs/content/docs/skills/${file}): Stale generated doc exists`
				);
			}
			writeErr(
				'Run "bun run skills:docs" to update generated Fumadocs skill pages.'
			);
		}
	}

	if (failed) {
		return 1;
	}

	writeOut(
		`Validated ${report.skillCount} skills successfully (0 errors, ${report.warnings.length} warnings).`
	);
	return 0;
}

function runSyncPolicyCommand(flags: Set<string>): number {
	const write = flags.has("--write") && !flags.has("--check");
	const normalizeHeaders = flags.has("--normalize-headers");
	const results = syncAllCodexPolicies({ write, normalizeHeaders });

	const changed = results.filter((item) => item.action !== "unchanged");

	if (!write) {
		for (const item of changed) {
			const reason = item.headerNormalized
				? "legacy header requires normalization"
				: item.drift.message;
			writeErr(`[DRIFT] ${item.file} (${item.action}): ${reason}`);
		}
		if (changed.length > 0) {
			writeErr(
				`${changed.length} skill(s) need Codex policy sync. Run "bun run skills:sync-policy".`
			);
			return 1;
		}
		writeOut(`All ${results.length} skills have in-sync Codex policies.`);
		return 0;
	}

	for (const item of changed) {
		const suffix = item.headerNormalized ? " (normalized header)" : "";
		writeOut(`[${item.action.toUpperCase()}] ${item.file}${suffix}`);
	}
	writeOut(
		`Processed ${results.length} skills (${changed.length} updated, ${results.length - changed.length} unchanged).`
	);
	return 0;
}

function runGenerateCommand(flags: Set<string>): number {
	const check = flags.has("--check");
	const result = generateCatalogArtifacts({ check });

	if (check) {
		if (result.driftedFiles.length > 0) {
			for (const file of result.driftedFiles) {
				writeErr(`[DRIFT] packages/skills/dist/${file}`);
			}
			writeErr('Run "bun run skills:generate" to refresh catalog artifacts.');
			return 1;
		}
		writeOut(
			`Catalog artifacts are up to date (${result.catalog.skills.length} skills).`
		);
		return 0;
	}

	writeOut(
		`Generated catalog for ${result.catalog.skills.length} skills (${result.writtenFiles.length} updated).`
	);
	return 0;
}

function runGenerateDocsCommand(flags: Set<string>): number {
	const check = flags.has("--check");
	const result = generateFumadocsSkillsDocs({ check });

	if (check) {
		if (result.driftedFiles.length > 0 || result.staleFiles.length > 0) {
			for (const file of result.driftedFiles) {
				writeErr(`[DRIFT] apps/fumadocs/content/docs/skills/${file}`);
			}
			for (const file of result.staleFiles) {
				writeErr(`[STALE] apps/fumadocs/content/docs/skills/${file}`);
			}
			writeErr('Run "bun run skills:docs" to sync generated Fumadocs pages.');
			return 1;
		}
		writeOut(
			`Fumadocs skill docs are up to date (${result.skillCount} skills).`
		);
		return 0;
	}

	writeOut(
		`Generated Fumadocs docs for ${result.skillCount} skills (${result.writtenFiles.length} written, ${result.deletedFiles.length} removed).`
	);
	return 0;
}

function main(): void {
	const [command, ...rest] = process.argv.slice(2);
	const flags = new Set(rest);

	let exitCode = 0;
	switch (command) {
		case "check":
			exitCode = runCheckCommand(flags);
			break;
		case "sync-policy":
			exitCode = runSyncPolicyCommand(flags);
			break;
		case "generate":
			exitCode = runGenerateCommand(flags);
			break;
		case "generate-docs":
			exitCode = runGenerateDocsCommand(flags);
			break;
		default:
			printUsage();
			exitCode = command ? 1 : 0;
			break;
	}

	process.exit(exitCode);
}

main();
