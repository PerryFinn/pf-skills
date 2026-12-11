import { join } from "node:path";
import { parseArgs } from "node:util";

import { type PolicySyncResult, syncAllCodexPolicies } from "./codex-policy";
import { generateCatalogArtifacts } from "./generate-catalog";
import { generateFumadocsSkillsDocs } from "./generate-fumadocs";
import type { ValidationIssue } from "./schema";
import { validateAllSkills } from "./validator";

export type CliOutputTarget =
	| ((chunk: string) => void)
	| {
			isTTY?: boolean;
			write: (chunk: string) => unknown;
	  };

export interface CliRunOptions {
	color?: boolean;
	env?: Record<string, string | undefined>;
	repoRoot?: string;
	stderr?: CliOutputTarget;
	stdout?: CliOutputTarget;
}

type CommandName = "check" | "sync-policy" | "generate" | "generate-docs";

interface CommandConfig {
	description: string;
	flags: readonly { description: string; name: string }[];
	options: Record<string, { short?: string; type: "boolean" }>;
	shortcut: string;
	usage: string;
}

interface Styler {
	bold: (text: string) => string;
	dim: (text: string) => string;
	error: (text: string) => string;
	info: (text: string) => string;
	success: (text: string) => string;
	warn: (text: string) => string;
}

interface CliContext {
	err: (line?: string) => void;
	errStyle: Styler;
	out: (line?: string) => void;
	outStyle: Styler;
	repoRoot?: string;
}

interface DiagnosticItem {
	code: string;
	file: string;
	line?: number;
	message: string;
	severity: "error" | "warning";
}

const CLI_ENTRYPOINT = "bun ./packages/skills/src/cli.ts";
const ANSI_ESC = "\u001b[";
const README_ISSUE_CODES = new Set([
	"MISSING_README",
	"README_MISSING_SKILL",
	"README_STALE_SKILL",
]);

const HELP_OPTION = { help: { type: "boolean", short: "h" } } as const;

const COMMANDS: Record<CommandName, CommandConfig> = {
	check: {
		description:
			"Validate skills, Codex policy parity, README table, and Fumadocs docs.",
		usage: `${CLI_ENTRYPOINT} check [--skip-docs] [--skip-readme]`,
		shortcut: "bun run skills:check",
		options: {
			...HELP_OPTION,
			"skip-docs": { type: "boolean" },
			"skip-readme": { type: "boolean" },
		},
		flags: [
			{ name: "--skip-docs", description: "Skip Fumadocs docs drift check" },
			{
				name: "--skip-readme",
				description: "Skip root README.md skill table check",
			},
			{ name: "-h, --help", description: "Show help for this command" },
		],
	},
	"sync-policy": {
		description:
			"Check or sync agents/openai.yaml invocation policy from SKILL.md.",
		usage: `${CLI_ENTRYPOINT} sync-policy [--check | --write] [--normalize-headers]`,
		shortcut: "bun run skills:sync-policy",
		options: {
			...HELP_OPTION,
			check: { type: "boolean" },
			write: { type: "boolean" },
			"normalize-headers": { type: "boolean" },
		},
		flags: [
			{
				name: "--check",
				description: "Verify policy parity without writing (default)",
			},
			{ name: "--write", description: "Write synced agents/openai.yaml files" },
			{
				name: "--normalize-headers",
				description: "Rewrite legacy mirror-assets/codex-policy.py headers",
			},
			{ name: "-h, --help", description: "Show help for this command" },
		],
	},
	generate: {
		description:
			"Generate or verify packages/skills/dist/catalog.{json,js,d.ts}.",
		usage: `${CLI_ENTRYPOINT} generate [--check]`,
		shortcut: "bun run skills:generate",
		options: {
			...HELP_OPTION,
			check: { type: "boolean" },
		},
		flags: [
			{
				name: "--check",
				description: "Verify catalog artifacts without writing",
			},
			{ name: "-h, --help", description: "Show help for this command" },
		],
	},
	"generate-docs": {
		description: "Generate or verify apps/fumadocs/content/docs/skills/*.mdx.",
		usage: `${CLI_ENTRYPOINT} generate-docs [--check]`,
		shortcut: "bun run skills:docs",
		options: {
			...HELP_OPTION,
			check: { type: "boolean" },
		},
		flags: [
			{
				name: "--check",
				description: "Verify Fumadocs skill pages without writing",
			},
			{ name: "-h, --help", description: "Show help for this command" },
		],
	},
};

const COMMAND_NAMES: readonly CommandName[] = [
	"check",
	"sync-policy",
	"generate",
	"generate-docs",
];

function isCommandName(value: string): value is CommandName {
	return Object.hasOwn(COMMANDS, value);
}

function shouldUseColor(
	explicitColor: boolean | undefined,
	env: Record<string, string | undefined>,
	target: CliOutputTarget
): boolean {
	if (explicitColor !== undefined) {
		return explicitColor;
	}
	if (env.NO_COLOR !== undefined && env.NO_COLOR !== "") {
		return false;
	}
	if (env.FORCE_COLOR !== undefined && env.FORCE_COLOR !== "") {
		return env.FORCE_COLOR !== "0";
	}
	if (env.TERM === "dumb") {
		return false;
	}
	return typeof target !== "function" && target.isTTY === true;
}

function createStyler(enabled: boolean): Styler {
	if (!enabled) {
		const id = (text: string): string => text;
		return { bold: id, dim: id, error: id, info: id, success: id, warn: id };
	}
	const wrap =
		(code: string) =>
		(text: string): string =>
			`${ANSI_ESC}${code}m${text}${ANSI_ESC}0m`;
	return {
		bold: wrap("1"),
		dim: wrap("2"),
		error: wrap("31"),
		info: wrap("36"),
		success: wrap("32"),
		warn: wrap("33"),
	};
}

function createLineWriter(target: CliOutputTarget): (line?: string) => void {
	return (line = ""): void => {
		const chunk = `${line}\n`;
		if (typeof target === "function") {
			target(chunk);
			return;
		}
		target.write(chunk);
	};
}

function createContext(options: CliRunOptions): CliContext {
	const env = options.env ?? process.env;
	const stdoutTarget: CliOutputTarget = options.stdout ?? process.stdout;
	const stderrTarget: CliOutputTarget = options.stderr ?? process.stderr;
	return {
		out: createLineWriter(stdoutTarget),
		err: createLineWriter(stderrTarget),
		outStyle: createStyler(shouldUseColor(options.color, env, stdoutTarget)),
		errStyle: createStyler(shouldUseColor(options.color, env, stderrTarget)),
		repoRoot: options.repoRoot,
	};
}

function formatDurationMs(startTime: number): string {
	return `${Math.max(0, Math.round(performance.now() - startTime))}ms`;
}

function printGlobalHelp(ctx: CliContext): void {
	const { out, outStyle: s } = ctx;
	out(s.bold("@pf-skills/skills CLI"));
	out();
	out(`${s.bold("Usage:")} ${CLI_ENTRYPOINT} <command> [flags]`);
	out();
	out(s.bold("Commands:"));
	for (const name of COMMAND_NAMES) {
		const cfg = COMMANDS[name];
		out(`  ${s.info(name.padEnd(14))} ${cfg.description}`);
	}
	out();
	out(s.bold("Shortcuts (from repo root):"));
	for (const name of COMMAND_NAMES) {
		out(`  ${s.info(COMMANDS[name].shortcut.padEnd(28))} (${name})`);
	}
	out();
	out(s.dim(`Run "${CLI_ENTRYPOINT} <command> --help" for command options.`));
}

function printCommandHelp(command: CommandName, ctx: CliContext): void {
	const { out, outStyle: s } = ctx;
	const cfg = COMMANDS[command];
	out(`${s.bold("Command:")} ${s.info(command)}`);
	out(cfg.description);
	out();
	out(`${s.bold("Usage:")} ${cfg.usage}`);
	out();
	out(s.bold("Options:"));
	for (const flag of cfg.flags) {
		out(`  ${s.info(flag.name.padEnd(20))} ${flag.description}`);
	}
}

function parseCommandOptions(
	command: CommandName,
	args: string[],
	ctx: CliContext
): Record<string, boolean | undefined> | null {
	const cfg = COMMANDS[command];
	try {
		const { values } = parseArgs({
			args,
			options: cfg.options,
			strict: true,
			allowPositionals: false,
		});
		if (command === "sync-policy" && values.check && values.write) {
			ctx.err(
				`${ctx.errStyle.error("Error:")} Cannot combine "--check" and "--write" for "sync-policy".`
			);
			return null;
		}
		return values as Record<string, boolean | undefined>;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		ctx.err(`${ctx.errStyle.error("Error:")} ${message}`);
		ctx.err(
			ctx.errStyle.dim(`Run "${CLI_ENTRYPOINT} ${command} --help" for usage.`)
		);
		return null;
	}
}

function renderDiagnostics(
	title: string,
	items: readonly DiagnosticItem[],
	write: (line?: string) => void,
	style: Styler
): void {
	if (items.length === 0) {
		return;
	}
	const grouped = new Map<string, DiagnosticItem[]>();
	for (const item of items) {
		const bucket = grouped.get(item.file) ?? [];
		bucket.push(item);
		grouped.set(item.file, bucket);
	}
	const files = [...grouped.keys()].sort((a, b) => a.localeCompare(b));

	write();
	write(style.bold(`${title} (${items.length}):`));
	for (const file of files) {
		write(`  ${style.bold(file)}`);
		const fileItems = [...(grouped.get(file) ?? [])].sort(
			(a, b) => (a.line ?? 0) - (b.line ?? 0) || a.code.localeCompare(b.code)
		);
		for (const item of fileItems) {
			const badge =
				item.severity === "error" ? style.error("ERROR") : style.warn("WARN ");
			const lineTag = item.line ? `${style.dim(`:${item.line}`)} ` : "";
			write(`    ${badge}  ${item.code}  ${lineTag}${item.message}`);
		}
	}
}

type CheckStatus = "FAIL" | "PASS" | "SKIP" | "WARN";

interface CheckRow {
	detail: string;
	label: string;
	status: CheckStatus;
}

function formatStatus(status: CheckStatus, style: Styler): string {
	switch (status) {
		case "PASS":
			return style.success(status);
		case "FAIL":
			return style.error(status);
		case "WARN":
			return style.warn(status);
		default:
			return style.dim(status);
	}
}

function partitionIssues(issues: readonly ValidationIssue[]): {
	policyIssues: ValidationIssue[];
	readmeIssues: ValidationIssue[];
	skillIssues: ValidationIssue[];
} {
	const policyIssues: ValidationIssue[] = [];
	const readmeIssues: ValidationIssue[] = [];
	const skillIssues: ValidationIssue[] = [];
	for (const issue of issues) {
		if (issue.code === "CODEX_POLICY_DRIFT") {
			policyIssues.push(issue);
		} else if (README_ISSUE_CODES.has(issue.code)) {
			readmeIssues.push(issue);
		} else {
			skillIssues.push(issue);
		}
	}
	return { policyIssues, readmeIssues, skillIssues };
}

function collectDocsCheck(
	skipDocs: boolean,
	reportOk: boolean,
	repoRoot?: string
): { diagnostics: DiagnosticItem[]; drifted: number; stale: number } {
	if (skipDocs || !reportOk) {
		return { diagnostics: [], drifted: 0, stale: 0 };
	}
	const docsResult = generateFumadocsSkillsDocs({ check: true, repoRoot });
	const diagnostics: DiagnosticItem[] = [
		...docsResult.driftedFiles.map((file) => ({
			code: "FUMADOCS_DRIFT",
			file: `apps/fumadocs/content/docs/skills/${file}`,
			message: "Generated doc is out of date",
			severity: "error" as const,
		})),
		...docsResult.staleFiles.map((file) => ({
			code: "FUMADOCS_STALE",
			file: `apps/fumadocs/content/docs/skills/${file}`,
			message: "Stale generated doc exists",
			severity: "error" as const,
		})),
	];
	return {
		diagnostics,
		drifted: docsResult.driftedFiles.length,
		stale: docsResult.staleFiles.length,
	};
}

function buildCheckRows(params: {
	docsDrifted: number;
	docsStale: number;
	policyCount: number;
	readmeCount: number;
	reportOk: boolean;
	skillCount: number;
	skillErrors: number;
	skillWarnings: number;
	skipDocs: boolean;
	skipReadme: boolean;
}): CheckRow[] {
	let skillsStatus: CheckStatus = "PASS";
	if (params.skillErrors > 0) {
		skillsStatus = "FAIL";
	} else if (params.skillWarnings > 0) {
		skillsStatus = "WARN";
	}

	let readmeRow: CheckRow = {
		status: "PASS",
		label: "README sync",
		detail: `in sync (${params.skillCount} skills)`,
	};
	if (params.skipReadme) {
		readmeRow = {
			status: "SKIP",
			label: "README sync",
			detail: "skipped (--skip-readme)",
		};
	} else if (params.readmeCount > 0) {
		readmeRow = {
			status: "FAIL",
			label: "README sync",
			detail: `${params.readmeCount} issue(s)`,
		};
	}

	let docsRow: CheckRow = {
		status: "PASS",
		label: "Fumadocs docs",
		detail: `in sync (${params.skillCount} skills)`,
	};
	if (params.skipDocs) {
		docsRow = {
			status: "SKIP",
			label: "Fumadocs docs",
			detail: "skipped (--skip-docs)",
		};
	} else if (!params.reportOk) {
		docsRow = {
			status: "SKIP",
			label: "Fumadocs docs",
			detail: "skipped (fix earlier errors first)",
		};
	} else if (params.docsDrifted > 0 || params.docsStale > 0) {
		docsRow = {
			status: "FAIL",
			label: "Fumadocs docs",
			detail: `${params.docsDrifted} drifted, ${params.docsStale} stale`,
		};
	}

	return [
		{
			status: skillsStatus,
			label: "Skills",
			detail: `${params.skillCount} checked (${params.skillErrors} errors, ${params.skillWarnings} warnings)`,
		},
		{
			status: params.policyCount > 0 ? "FAIL" : "PASS",
			label: "Codex policy",
			detail:
				params.policyCount > 0
					? `${params.policyCount} drifted`
					: `${params.skillCount} in sync`,
		},
		readmeRow,
		docsRow,
	];
}

function renderCheckHints(
	params: { hasDocsDrift: boolean; hasPolicy: boolean; hasReadme: boolean },
	ctx: CliContext
): void {
	const hints: string[] = [];
	if (params.hasPolicy) {
		hints.push("bun run skills:sync-policy");
	}
	if (params.hasDocsDrift) {
		hints.push("bun run skills:docs");
	}
	if (params.hasReadme) {
		hints.push("Update README.md skill table links to match skills/*/SKILL.md");
	}
	if (hints.length === 0) {
		return;
	}
	ctx.err();
	ctx.err(ctx.errStyle.bold("Suggested fixes:"));
	for (const hint of hints) {
		ctx.err(`  - ${hint}`);
	}
}

function runCheckCommand(
	flags: Record<string, boolean | undefined>,
	ctx: CliContext
): number {
	const startTime = performance.now();
	const skipDocs = Boolean(flags["skip-docs"]);
	const skipReadme = Boolean(flags["skip-readme"]);

	const report = validateAllSkills({
		repoRoot: ctx.repoRoot,
		checkReadme: !skipReadme,
	});
	const { policyIssues, readmeIssues, skillIssues } = partitionIssues(
		report.issues
	);
	const docsCheck = collectDocsCheck(skipDocs, report.ok, ctx.repoRoot);

	const diagnostics: DiagnosticItem[] = [
		...report.issues.map((issue) => ({
			code: issue.code,
			file: issue.file,
			line: issue.line,
			message: issue.message,
			severity: issue.severity,
		})),
		...docsCheck.diagnostics,
	];
	const errors = diagnostics.filter((item) => item.severity === "error");
	const warnings = diagnostics.filter((item) => item.severity === "warning");
	const failed = errors.length > 0;
	const duration = formatDurationMs(startTime);

	const rows = buildCheckRows({
		docsDrifted: docsCheck.drifted,
		docsStale: docsCheck.stale,
		policyCount: policyIssues.length,
		readmeCount: readmeIssues.length,
		reportOk: report.ok,
		skillCount: report.skillCount,
		skillErrors: skillIssues.filter((item) => item.severity === "error").length,
		skillWarnings: skillIssues.filter((item) => item.severity === "warning")
			.length,
		skipDocs,
		skipReadme,
	});

	const writeSummary = failed ? ctx.err : ctx.out;
	const style = failed ? ctx.errStyle : ctx.outStyle;
	writeSummary(style.bold("Skills Check Summary"));
	for (const row of rows) {
		writeSummary(
			`  ${formatStatus(row.status, style)}  ${row.label.padEnd(14)} ${row.detail}`
		);
	}

	if (failed) {
		renderDiagnostics("Errors", errors, ctx.err, ctx.errStyle);
		renderDiagnostics("Warnings", warnings, ctx.err, ctx.errStyle);
		renderCheckHints(
			{
				hasDocsDrift: docsCheck.drifted > 0 || docsCheck.stale > 0,
				hasPolicy: policyIssues.length > 0,
				hasReadme: readmeIssues.length > 0,
			},
			ctx
		);
		ctx.err();
		ctx.err(
			`${ctx.errStyle.bold("Result:")} ${ctx.errStyle.error("FAIL")} (${errors.length} errors, ${warnings.length} warnings) | ${ctx.errStyle.dim(duration)}`
		);
		return 1;
	}

	ctx.out();
	ctx.out(
		`${ctx.outStyle.bold("Result:")} ${ctx.outStyle.success("PASS")} (${report.skillCount} skills, ${warnings.length} warnings) | ${ctx.outStyle.dim(duration)}`
	);
	renderDiagnostics("Warnings", warnings, ctx.err, ctx.errStyle);
	return 0;
}

function formatPolicyDriftReason(item: PolicySyncResult): string {
	const hasPolicyDrift = item.drift.status !== "in-sync";
	if (hasPolicyDrift && item.headerNormalized) {
		return `${item.drift.message}; legacy header requires normalization`;
	}
	if (item.headerNormalized) {
		return "legacy header requires normalization";
	}
	return item.drift.message;
}

function formatSyncPolicyFix(changed: readonly PolicySyncResult[]): string {
	const onlyHeaderDrift = changed.every(
		(item) => item.headerNormalized && item.drift.status === "in-sync"
	);
	if (onlyHeaderDrift) {
		return `${CLI_ENTRYPOINT} sync-policy --write --normalize-headers`;
	}
	if (changed.some((item) => item.headerNormalized)) {
		return "bun run skills:sync-policy (add --normalize-headers to normalize legacy headers)";
	}
	return "bun run skills:sync-policy";
}

function runSyncPolicyCommand(
	flags: Record<string, boolean | undefined>,
	ctx: CliContext
): number {
	const startTime = performance.now();
	const write = Boolean(flags.write) && !flags.check;
	const normalizeHeaders = Boolean(flags["normalize-headers"]);
	const results = syncAllCodexPolicies({
		repoRoot: ctx.repoRoot,
		write,
		normalizeHeaders,
	});
	const changed = results.filter((item) => item.action !== "unchanged");
	const duration = formatDurationMs(startTime);

	if (!write) {
		if (changed.length === 0) {
			ctx.out(
				`${ctx.outStyle.success("PASS")}  Codex policy: ${results.length} skills in sync | ${ctx.outStyle.dim(duration)}`
			);
			return 0;
		}
		for (const item of changed) {
			ctx.err(
				`  ${ctx.errStyle.error("[DRIFT]")}  ${item.file} (${item.action}): ${formatPolicyDriftReason(item)}`
			);
		}
		ctx.err(
			`${ctx.errStyle.bold("Suggested fix:")} ${ctx.errStyle.info(formatSyncPolicyFix(changed))}`
		);
		return 1;
	}

	for (const item of changed) {
		const suffix = item.headerNormalized ? " (normalized header)" : "";
		ctx.out(`  [${item.action.toUpperCase()}]  ${item.file}${suffix}`);
	}
	ctx.out(
		`${ctx.outStyle.success("PASS")}  Synced Codex policies (${changed.length} changed, ${results.length - changed.length} unchanged) | ${ctx.outStyle.dim(duration)}`
	);
	return 0;
}

function runGenerateCommand(
	flags: Record<string, boolean | undefined>,
	ctx: CliContext
): number {
	const startTime = performance.now();
	const check = Boolean(flags.check);
	const result = generateCatalogArtifacts({
		check,
		repoRoot: ctx.repoRoot,
		outDir: ctx.repoRoot
			? join(ctx.repoRoot, "packages", "skills", "dist")
			: undefined,
	});
	const duration = formatDurationMs(startTime);

	if (check) {
		if (result.driftedFiles.length > 0) {
			for (const file of result.driftedFiles) {
				ctx.err(
					`  ${ctx.errStyle.error("[DRIFT]")}  packages/skills/dist/${file}`
				);
			}
			ctx.err(
				`${ctx.errStyle.bold("Suggested fix:")} ${ctx.errStyle.info("bun run skills:generate")}`
			);
			return 1;
		}
		ctx.out(
			`${ctx.outStyle.success("PASS")}  Catalog artifacts up to date (${result.catalog.skills.length} skills) | ${ctx.outStyle.dim(duration)}`
		);
		return 0;
	}

	for (const file of result.writtenFiles) {
		ctx.out(`  [WRITTEN]  packages/skills/dist/${file}`);
	}
	ctx.out(
		`${ctx.outStyle.success("PASS")}  Catalog generated (${result.catalog.skills.length} skills, ${result.writtenFiles.length} written) | ${ctx.outStyle.dim(duration)}`
	);
	return 0;
}

function runGenerateDocsCommand(
	flags: Record<string, boolean | undefined>,
	ctx: CliContext
): number {
	const startTime = performance.now();
	const check = Boolean(flags.check);
	const result = generateFumadocsSkillsDocs({
		check,
		repoRoot: ctx.repoRoot,
	});
	const duration = formatDurationMs(startTime);

	if (check) {
		if (result.driftedFiles.length > 0 || result.staleFiles.length > 0) {
			for (const file of result.driftedFiles) {
				ctx.err(
					`  ${ctx.errStyle.error("[DRIFT]")}  apps/fumadocs/content/docs/skills/${file}`
				);
			}
			for (const file of result.staleFiles) {
				ctx.err(
					`  ${ctx.errStyle.warn("[STALE]")}  apps/fumadocs/content/docs/skills/${file}`
				);
			}
			ctx.err(
				`${ctx.errStyle.bold("Suggested fix:")} ${ctx.errStyle.info("bun run skills:docs")}`
			);
			return 1;
		}
		ctx.out(
			`${ctx.outStyle.success("PASS")}  Fumadocs skill docs up to date (${result.skillCount} skills) | ${ctx.outStyle.dim(duration)}`
		);
		return 0;
	}

	for (const file of result.writtenFiles) {
		ctx.out(`  [WRITTEN]  apps/fumadocs/content/docs/skills/${file}`);
	}
	for (const file of result.deletedFiles) {
		ctx.out(`  [DELETED]  apps/fumadocs/content/docs/skills/${file}`);
	}
	ctx.out(
		`${ctx.outStyle.success("PASS")}  Fumadocs skill docs generated (${result.skillCount} skills, ${result.writtenFiles.length} written, ${result.deletedFiles.length} removed) | ${ctx.outStyle.dim(duration)}`
	);
	return 0;
}

export function runCli(argv: string[], options: CliRunOptions = {}): number {
	const ctx = createContext(options);
	const [command, ...rest] = argv;

	if (!command || command === "-h" || command === "--help") {
		printGlobalHelp(ctx);
		return 0;
	}

	if (!isCommandName(command)) {
		ctx.err(`${ctx.errStyle.error("Error:")} Unknown command "${command}".`);
		ctx.err(`Available commands: ${COMMAND_NAMES.join(", ")}`);
		ctx.err(ctx.errStyle.dim(`Run "${CLI_ENTRYPOINT} --help" for usage.`));
		return 1;
	}

	const flags = parseCommandOptions(command, rest, ctx);
	if (!flags) {
		return 1;
	}

	if (flags.help) {
		printCommandHelp(command, ctx);
		return 0;
	}

	try {
		switch (command) {
			case "check":
				return runCheckCommand(flags, ctx);
			case "sync-policy":
				return runSyncPolicyCommand(flags, ctx);
			case "generate":
				return runGenerateCommand(flags, ctx);
			case "generate-docs":
				return runGenerateDocsCommand(flags, ctx);
			default:
				return 1;
		}
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		ctx.err(`${ctx.errStyle.error("Error:")} ${message}`);
		return 1;
	}
}

if (import.meta.main) {
	process.exit(runCli(process.argv.slice(2)));
}
