import {
	MarkdownCopyButton,
	ViewOptionsPopover,
} from "fumadocs-ui/layouts/docs/page";
import {
	type CSSProperties,
	type HTMLAttributes,
	useEffect,
	useId,
} from "react";

import {
	AlertCircleIcon,
	BookOpenIcon,
	CheckIcon,
	CopyIcon,
	ExternalLinkIcon,
	FileCodeIcon,
	FileImageIcon,
	FileTextIcon,
	SettingsIcon,
	SparklesIcon,
	TerminalIcon,
} from "@/components/skill-icons";
import { writeClipboardText } from "@/lib/clipboard";
import { gitConfig } from "@/lib/shared";
import {
	formatByteSize,
	getSkillCopyStrings,
	type SkillFileKind,
	type SkillPageMeta,
} from "@/lib/skill-types";

export interface SkillShowcaseProps {
	description?: string;
	githubUrl: string;
	lang?: string;
	markdownUrl: string;
	skill: SkillPageMeta;
}

type InvokerButtonProps = HTMLAttributes<HTMLButtonElement> & {
	command?: string;
	commandfor?: string;
};

interface CommandLikeEvent extends Event {
	command?: string;
	source?: Element | null;
}

const copyTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();
let lastAnnouncement = "";

function reportCopyStatus(button: HTMLElement, ok: boolean): void {
	const tip = button.nextElementSibling;
	const existing = copyTimers.get(button);
	if (existing !== undefined) {
		clearTimeout(existing);
	}
	button.removeAttribute("data-copied");
	button.removeAttribute("data-failed");

	const okLabel = button.dataset.copiedLabel ?? "Copied";
	const errLabel = button.dataset.failedLabel ?? "Copy failed";
	let message = ok ? okLabel : errLabel;
	if (message === lastAnnouncement) {
		message = `${message}\u00A0`;
	}
	lastAnnouncement = message;

	if (tip instanceof HTMLElement) {
		tip.textContent = "";
	}
	// Force reflow so repeat clicks restart feedback animation cleanly
	button.getBoundingClientRect();
	button.setAttribute(ok ? "data-copied" : "data-failed", "");

	requestAnimationFrame(() => {
		if (tip instanceof HTMLElement) {
			tip.textContent = message;
		}
	});

	copyTimers.set(
		button,
		setTimeout(() => {
			button.removeAttribute("data-copied");
			button.removeAttribute("data-failed");
			if (tip instanceof HTMLElement) {
				tip.textContent = "";
			}
		}, 2000)
	);
}

async function copyTargetText(
	button: HTMLElement,
	target: HTMLElement
): Promise<void> {
	const rawText =
		target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
			? target.value
			: target.innerText.trim();
	if (!rawText) {
		return;
	}
	reportCopyStatus(button, await writeClipboardText(rawText));
}

function toggleReferencePanel(button: HTMLElement, target: HTMLElement): void {
	const isCurrentlyHidden = target.hasAttribute("hidden");
	if (isCurrentlyHidden) {
		target.removeAttribute("hidden");
		button.setAttribute("aria-expanded", "true");
	} else {
		target.setAttribute("hidden", "until-found");
		button.setAttribute("aria-expanded", "false");
	}
}

function expandReferenceForHash(hash: string): void {
	if (!hash || hash === "#") {
		return;
	}
	let id: string;
	try {
		id = decodeURIComponent(hash.slice(1));
	} catch {
		return;
	}
	if (!id) {
		return;
	}
	const el = document.getElementById(id);
	if (!el) {
		return;
	}
	const hiddenBody =
		el.closest<HTMLElement>(".skill-ref-body[hidden]") ??
		el.querySelector<HTMLElement>(".skill-ref-body[hidden]");
	if (!hiddenBody?.id) {
		return;
	}
	hiddenBody.removeAttribute("hidden");
	const trigger = document.querySelector<HTMLElement>(
		`[commandfor="${CSS.escape(hiddenBody.id)}"]`
	);
	trigger?.setAttribute("aria-expanded", "true");
}

function expandUnsupportedUntilFound(): void {
	if ("onbeforematch" in HTMLElement.prototype) {
		return;
	}
	for (const hiddenEl of document.querySelectorAll<HTMLElement>(
		'[hidden="until-found"]'
	)) {
		hiddenEl.removeAttribute("hidden");
		if (hiddenEl.id) {
			const trigger = document.querySelector<HTMLElement>(
				`[commandfor="${CSS.escape(hiddenEl.id)}"]`
			);
			trigger?.setAttribute("aria-expanded", "true");
		}
	}
}

function useSkillPageInteractions(): void {
	useEffect(() => {
		const handleCommand = (event: Event) => {
			const { command, source, target } = event as CommandLikeEvent;
			if (!(source instanceof HTMLElement && target instanceof HTMLElement)) {
				return;
			}
			if (command === "--copy") {
				copyTargetText(source, target);
			} else if (command === "--toggle-ref") {
				toggleReferencePanel(source, target);
			}
		};

		const handleFallbackClick = (event: MouseEvent) => {
			if (event.defaultPrevented || !(event.target instanceof Element)) {
				return;
			}
			const button = event.target.closest<HTMLElement>(
				'button[command="--copy"], button[command="--toggle-ref"]'
			);
			if (!button) {
				return;
			}
			const command = button.getAttribute("command");
			const targetId = button.getAttribute("commandfor");
			if (!targetId) {
				return;
			}
			const target = document.getElementById(targetId);
			if (!target) {
				return;
			}
			if (command === "--copy") {
				copyTargetText(button, target);
			} else if (command === "--toggle-ref") {
				toggleReferencePanel(button, target);
			}
		};

		const handleHashLinkClick = (event: MouseEvent) => {
			if (
				event.defaultPrevented ||
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.altKey ||
				event.shiftKey ||
				!(event.target instanceof Element)
			) {
				return;
			}
			const anchor = event.target.closest<HTMLAnchorElement>("a[href]");
			if (!anchor) {
				return;
			}
			const href = anchor.getAttribute("href");
			if (!href) {
				return;
			}
			if (href.startsWith("#")) {
				expandReferenceForHash(href);
				return;
			}
			if (
				anchor.origin === window.location.origin &&
				anchor.pathname === window.location.pathname &&
				anchor.hash.length > 1
			) {
				expandReferenceForHash(anchor.hash);
			}
		};

		const handleBeforeMatch = (event: Event) => {
			const { target } = event;
			if (!(target instanceof HTMLElement && target.id)) {
				return;
			}
			const trigger = document.querySelector<HTMLElement>(
				`[commandfor="${CSS.escape(target.id)}"]`
			);
			trigger?.setAttribute("aria-expanded", "true");
		};

		const handleHashChange = () => {
			expandReferenceForHash(window.location.hash);
		};

		const handlePageLoad = () => {
			expandUnsupportedUntilFound();
			expandReferenceForHash(window.location.hash);
		};

		const supportsInvokerCommands = "CommandEvent" in window;
		if (supportsInvokerCommands) {
			document.addEventListener("command", handleCommand, true);
		} else {
			document.addEventListener("click", handleFallbackClick);
		}

		// Use capture phase so same-page hash links expand before Astro ClientRouter
		// calls preventDefault() and performs its own hash scroll/navigation.
		document.addEventListener("click", handleHashLinkClick, true);
		document.addEventListener("beforematch", handleBeforeMatch);
		document.addEventListener("astro:page-load", handlePageLoad);
		window.addEventListener("hashchange", handleHashChange);

		expandUnsupportedUntilFound();
		expandReferenceForHash(window.location.hash);

		return () => {
			if (supportsInvokerCommands) {
				document.removeEventListener("command", handleCommand, true);
			} else {
				document.removeEventListener("click", handleFallbackClick);
			}
			document.removeEventListener("click", handleHashLinkClick, true);
			document.removeEventListener("beforematch", handleBeforeMatch);
			document.removeEventListener("astro:page-load", handlePageLoad);
			window.removeEventListener("hashchange", handleHashChange);
		};
	}, []);
}

interface SkillCopyButtonProps {
	ariaLabel: string;
	className?: string;
	copiedLabel: string;
	failedLabel: string;
	targetId: string;
}

function SkillCopyButton({
	targetId,
	ariaLabel,
	copiedLabel,
	failedLabel,
	className = "",
}: SkillCopyButtonProps) {
	const invokerProps: InvokerButtonProps = {
		command: "--copy",
		commandfor: targetId,
	};

	return (
		<span className="skill-copy relative inline-flex shrink-0 items-center">
			<button
				{...invokerProps}
				aria-label={ariaLabel}
				className={`skill-copy-btn inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg border border-fd-border bg-fd-background px-2 text-fd-muted-foreground transition-colors duration-150 hover:bg-fd-accent hover:text-fd-foreground focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2 ${className}`}
				data-copied-label={copiedLabel}
				data-failed-label={failedLabel}
				type="button"
			>
				<CopyIcon className="skill-copy-icon-idle size-3.5" />
				<CheckIcon className="skill-copy-icon-ok size-3.5 text-emerald-600 dark:text-emerald-400" />
				<AlertCircleIcon className="skill-copy-icon-err size-3.5 text-red-600 dark:text-red-400" />
			</button>
			<span className="skill-copy-tip" role="status" />
		</span>
	);
}

function FileKindIcon({ kind }: { kind: SkillFileKind }) {
	switch (kind) {
		case "skill":
			return (
				<FileTextIcon className="size-3.5 shrink-0 text-fd-foreground/80" />
			);
		case "reference":
			return (
				<BookOpenIcon className="size-3.5 shrink-0 text-fd-muted-foreground" />
			);
		case "openai-config":
			return (
				<SettingsIcon className="size-3.5 shrink-0 text-fd-muted-foreground" />
			);
		case "asset":
			return (
				<FileImageIcon className="size-3.5 shrink-0 text-fd-muted-foreground" />
			);
		default:
			return (
				<FileCodeIcon className="size-3.5 shrink-0 text-fd-muted-foreground" />
			);
	}
}

function renderInstallCommandTokens(command: string) {
	const parts = command.split(" ");
	if (parts.length < 4) {
		return command;
	}
	const [runner, ...rest] = parts;
	return (
		<>
			<span className="text-fd-muted-foreground">{runner}</span>{" "}
			<span>{rest.join(" ")}</span>
		</>
	);
}

function SkillHeroIcon({
	brandColor,
	iconDataUri,
	isAutoCapable,
}: {
	brandColor?: string;
	iconDataUri?: string;
	isAutoCapable: boolean;
}) {
	const tileClass = brandColor
		? "skill-icon-tile skill-icon-tile-branded flex size-12 shrink-0 items-center justify-center rounded-2xl border shadow-2xs sm:size-13"
		: "skill-icon-tile flex size-12 shrink-0 items-center justify-center rounded-2xl border border-fd-border bg-fd-card text-fd-foreground shadow-2xs sm:size-13";

	if (iconDataUri) {
		return (
			<div className={tileClass}>
				<img
					alt=""
					aria-hidden="true"
					className="size-7 object-contain"
					height={28}
					src={iconDataUri}
					width={28}
				/>
			</div>
		);
	}

	return (
		<div className={tileClass}>
			{isAutoCapable ? (
				<SparklesIcon className="size-5 text-fd-foreground/85" />
			) : (
				<TerminalIcon className="size-5 text-fd-foreground/85" />
			)}
		</div>
	);
}

const FILE_KIND_ORDER: Record<SkillFileKind, number> = {
	skill: 0,
	reference: 1,
	extra: 2,
	asset: 3,
	"openai-config": 4,
};

function SkillFilesDisclosure({
	skill,
	lang,
	repoBaseUrl,
}: {
	lang?: string;
	repoBaseUrl: string;
	skill: SkillPageMeta;
}) {
	const t = getSkillCopyStrings(lang);
	const refSlugByPath = new Map(
		skill.references.map((ref) => [ref.path, ref.slug])
	);
	const sortedFiles = [...skill.files].sort(
		(a, b) =>
			FILE_KIND_ORDER[a.kind] - FILE_KIND_ORDER[b.kind] ||
			a.path.localeCompare(b.path)
	);

	return (
		<details className="skill-files-details">
			<summary className="skill-files-summary rounded-b-[11px] px-4 py-2.5 font-medium text-fd-muted-foreground text-xs transition-colors duration-150 hover:bg-fd-accent/40 hover:text-fd-foreground focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-[-2px]">
				<span className="tabular-nums">
					{t.packageFilesTitle(skill.fileCount)}
				</span>
			</summary>
			<div className="rounded-b-[11px] border-fd-border/70 border-t bg-fd-background/60 px-4 py-2.5">
				<ul className="divide-y divide-fd-border/50">
					{sortedFiles.map((file) => {
						const refSlug = refSlugByPath.get(file.path);
						const href = refSlug
							? `#ref-${refSlug}`
							: `${repoBaseUrl}/${encodeURI(file.path)}`;
						const isExternal = !refSlug;
						return (
							<li
								className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0.5 last:pb-0.5"
								key={file.path}
							>
								<a
									className="group inline-flex min-w-0 cursor-pointer items-center gap-2 text-fd-foreground text-xs transition-colors duration-150 hover:text-fd-primary focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
									href={href}
									rel={isExternal ? "noopener noreferrer" : undefined}
									target={isExternal ? "_blank" : undefined}
								>
									<FileKindIcon kind={file.kind} />
									<code className="break-all font-mono text-[12px] group-hover:underline">
										{file.path}
									</code>
								</a>
								<div className="flex shrink-0 items-center gap-2 text-[11px] text-fd-muted-foreground">
									<span className="rounded-md bg-fd-secondary px-1.5 py-0.5 font-medium">
										{t.fileKindLabels[file.kind]}
									</span>
									<span className="min-w-12 text-right font-mono tabular-nums">
										{formatByteSize(file.size)}
									</span>
								</div>
							</li>
						);
					})}
				</ul>
			</div>
		</details>
	);
}

function SkillSpecGrid({
	skill,
	lang,
	githubUrl,
	isAutoCapable,
}: {
	githubUrl: string;
	isAutoCapable: boolean;
	lang?: string;
	skill: SkillPageMeta;
}) {
	const t = getSkillCopyStrings(lang);
	const bundleBreakdownParts: string[] = [];
	if (skill.references.length > 0) {
		bundleBreakdownParts.push(t.referencesBadge(skill.references.length));
	}
	if (skill.hasAssets) {
		bundleBreakdownParts.push(lang === "zh-CN" ? "含图标资源" : "with assets");
	}

	return (
		<dl className="skill-spec-grid grid border-fd-border/80 border-b">
			<div className="skill-spec-cell px-4 py-3">
				<dt className="font-medium text-[11px] text-fd-muted-foreground uppercase tracking-wide">
					{t.invocationLabel}
				</dt>
				<dd className="mt-1 flex flex-col gap-0.5">
					<span className="font-medium text-[13px] text-fd-foreground">
						{isAutoCapable ? t.modelOrExplicitBadge : t.explicitBadge}
					</span>
					<span className="font-mono text-[11px] text-fd-muted-foreground">
						{isAutoCapable ? t.modelOrExplicitPolicyHint : t.explicitPolicyHint}
					</span>
				</dd>
			</div>

			<div className="skill-spec-cell px-4 py-3">
				<dt className="font-medium text-[11px] text-fd-muted-foreground uppercase tracking-wide">
					{t.triggerLabel}
				</dt>
				<dd className="mt-1 flex flex-col gap-0.5">
					<span className="break-all font-medium font-mono text-[13px] text-fd-foreground">
						/{skill.slug}
						{skill.argumentHint ? ` ${skill.argumentHint}` : ""}
					</span>
					<span className="font-mono text-[11px] text-fd-muted-foreground">
						${skill.slug}
					</span>
				</dd>
			</div>

			<div className="skill-spec-cell px-4 py-3">
				<dt className="font-medium text-[11px] text-fd-muted-foreground uppercase tracking-wide">
					{t.bundleLabel}
				</dt>
				<dd className="mt-1 flex flex-col gap-0.5">
					<span className="font-medium text-[13px] text-fd-foreground tabular-nums">
						{t.filesSummary(skill.fileCount)}
					</span>
					<span className="text-[11px] text-fd-muted-foreground">
						{bundleBreakdownParts.length > 0
							? bundleBreakdownParts.join(" · ")
							: "SKILL.md + openai.yaml"}
					</span>
				</dd>
			</div>

			<div className="skill-spec-cell px-4 py-3">
				<dt className="font-medium text-[11px] text-fd-muted-foreground uppercase tracking-wide">
					{t.sourceLabel}
				</dt>
				<dd className="mt-1 flex flex-col gap-0.5">
					<a
						className="inline-flex cursor-pointer items-center gap-1 font-medium text-[13px] text-fd-foreground underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
						href={githubUrl}
						rel="noopener noreferrer"
						target="_blank"
					>
						<span>{t.viewOnGitHub}</span>
						<ExternalLinkIcon className="size-3 shrink-0 text-fd-muted-foreground" />
					</a>
					<span
						className="truncate font-mono text-[11px] text-fd-muted-foreground"
						title={`skills/${skill.slug}/SKILL.md`}
					>
						skills/{skill.slug}/SKILL.md
					</span>
				</dd>
			</div>
		</dl>
	);
}

export function SkillShowcase({
	skill,
	description,
	lang,
	markdownUrl,
	githubUrl,
}: SkillShowcaseProps) {
	useSkillPageInteractions();

	const baseId = useId();
	const installCmdId = `${baseId}-install`;
	const triggerCmdId = `${baseId}-trigger`;
	const promptId = `${baseId}-prompt`;

	const t = getSkillCopyStrings(lang);
	const isAutoCapable = skill.invocationMode === "model-or-explicit";
	const refHeadingAnchor = lang === "zh-CN" ? "#参考文档" : "#references";
	const repoBaseUrl = `https://github.com/${gitConfig.user}/${gitConfig.repo}/blob/${gitConfig.branch}/skills/${skill.slug}`;
	const accentStyle = skill.brandColor
		? ({ "--skill-accent": skill.brandColor } as CSSProperties)
		: undefined;

	return (
		<div className="skill-showcase not-prose mb-8" style={accentStyle}>
			{/* Top badges + Fumadocs page actions */}
			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-2">
					<span
						className={
							isAutoCapable
								? "inline-flex min-h-6 items-center gap-1.5 rounded-full border border-emerald-600/25 bg-emerald-500/10 px-2.5 py-0.5 font-medium text-emerald-700 text-xs dark:border-emerald-400/25 dark:text-emerald-300"
								: "inline-flex min-h-6 items-center gap-1.5 rounded-full border border-amber-600/25 bg-amber-500/10 px-2.5 py-0.5 font-medium text-amber-800 text-xs dark:border-amber-400/25 dark:text-amber-300"
						}
					>
						{isAutoCapable ? (
							<SparklesIcon className="size-3 shrink-0" />
						) : (
							<TerminalIcon className="size-3 shrink-0" />
						)}
						<span>
							{isAutoCapable ? t.modelOrExplicitBadge : t.explicitBadge}
						</span>
					</span>

					{skill.references.length > 0 ? (
						<a
							className="inline-flex min-h-6 cursor-pointer items-center gap-1.5 rounded-full border border-fd-border bg-fd-background px-2.5 py-0.5 font-medium text-fd-muted-foreground text-xs transition-colors duration-150 hover:border-fd-foreground/30 hover:text-fd-foreground focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
							href={refHeadingAnchor}
						>
							<BookOpenIcon className="size-3 shrink-0" />
							<span className="tabular-nums">
								{t.referencesBadge(skill.references.length)}
							</span>
						</a>
					) : null}
				</div>

				<div className="flex items-center gap-2">
					<MarkdownCopyButton markdownUrl={markdownUrl} />
					<ViewOptionsPopover githubUrl={githubUrl} markdownUrl={markdownUrl} />
				</div>
			</div>

			{/* Hero Identity Row */}
			<header className="mb-6 flex items-start gap-4">
				<SkillHeroIcon
					brandColor={skill.brandColor}
					iconDataUri={skill.iconDataUri}
					isAutoCapable={isAutoCapable}
				/>

				<div className="min-w-0 flex-1">
					<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
						<h1 className="skill-hero-title font-semibold text-2xl text-fd-foreground tracking-tight sm:text-[1.875rem] sm:leading-tight">
							{skill.displayName}
						</h1>
						<div className="inline-flex items-center gap-1 rounded-lg border border-fd-border bg-fd-card/80 py-0.5 pr-1 pl-2.5">
							<code
								className="font-medium font-mono text-fd-foreground/90 text-xs"
								id={triggerCmdId}
							>
								/{skill.slug}
							</code>
							{skill.argumentHint ? (
								<span className="font-mono text-fd-muted-foreground text-xs">
									{skill.argumentHint}
								</span>
							) : null}
							<SkillCopyButton
								ariaLabel={t.copyTrigger}
								className="!min-h-6 !min-w-6 !rounded-md !border-0 !bg-transparent !px-1 hover:!bg-fd-accent"
								copiedLabel={t.copied}
								failedLabel={t.copyFailed}
								targetId={triggerCmdId}
							/>
						</div>
					</div>
					{description ? (
						<p className="skill-hero-desc mt-2 max-w-[66ch] text-[15px] text-fd-muted-foreground leading-relaxed sm:text-base">
							{description}
						</p>
					) : null}
				</div>
			</header>

			{/* Unified Console Card: Install + Metadata Spec Grid + Prompt + References + File Tree */}
			<div className="skill-console rounded-xl border border-fd-border bg-fd-card/50 shadow-2xs">
				{/* Row 1: Terminal-style Install Bar */}
				<div className="flex items-center gap-3 rounded-t-[11px] border-fd-border border-b bg-fd-background/85 px-4 py-3 dark:bg-fd-background/60">
					<span
						aria-hidden="true"
						className="select-none font-mono font-semibold text-fd-muted-foreground text-xs"
					>
						$
					</span>
					<div className="skill-install-scroll min-w-0 flex-1 overflow-x-auto">
						<code
							className="block whitespace-nowrap font-mono text-[13px] text-fd-foreground"
							id={installCmdId}
						>
							{renderInstallCommandTokens(skill.installCommand)}
						</code>
					</div>
					<SkillCopyButton
						ariaLabel={t.copyCommand}
						copiedLabel={t.copied}
						failedLabel={t.copyFailed}
						targetId={installCmdId}
					/>
				</div>

				{/* Row 2: Container-Responsive Spec Strip */}
				<SkillSpecGrid
					githubUrl={githubUrl}
					isAutoCapable={isAutoCapable}
					lang={lang}
					skill={skill}
				/>

				{/* Row 3 (Optional): Starter Prompt */}
				{skill.defaultPrompt ? (
					<div className="flex items-start gap-3 border-fd-border/80 border-b bg-fd-primary/[0.025] px-4 py-3 dark:bg-fd-primary/[0.04]">
						<SparklesIcon className="mt-0.5 size-4 shrink-0 text-fd-muted-foreground" />
						<div className="min-w-0 flex-1">
							<div className="font-medium text-[11px] text-fd-muted-foreground uppercase tracking-wide">
								{t.starterPromptLabel}
							</div>
							<p
								className="mt-1 text-[13.5px] text-fd-foreground leading-relaxed"
								id={promptId}
							>
								{skill.defaultPrompt}
							</p>
						</div>
						<SkillCopyButton
							ariaLabel={t.copyPrompt}
							copiedLabel={t.copied}
							failedLabel={t.copyFailed}
							targetId={promptId}
						/>
					</div>
				) : null}

				{/* Row 4 (Optional): Bundled References Quick Jump */}
				{skill.references.length > 0 ? (
					<div className="flex flex-wrap items-center gap-2 border-fd-border/80 border-b px-4 py-2.5">
						<span className="font-medium text-[11px] text-fd-muted-foreground uppercase tracking-wide">
							{t.referencesQuickJump}
						</span>
						<div className="flex flex-wrap items-center gap-1.5">
							{skill.references.map((ref) => (
								<a
									className="inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-fd-border bg-fd-background px-2.5 py-1 font-medium text-fd-foreground text-xs transition-colors duration-150 hover:border-fd-foreground/30 hover:bg-fd-accent/60 focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
									href={`#ref-${ref.slug}`}
									key={ref.slug}
								>
									<BookOpenIcon className="size-3 shrink-0 text-fd-muted-foreground" />
									<span>{ref.title}</span>
								</a>
							))}
						</div>
					</div>
				) : null}

				{/* Row 5: Collapsible Package Files Disclosure */}
				<SkillFilesDisclosure
					lang={lang}
					repoBaseUrl={repoBaseUrl}
					skill={skill}
				/>
			</div>

			{/* Crisp Transition Divider into SKILL.md Body */}
			<div className="mt-8 flex items-center gap-3">
				<div className="inline-flex items-center gap-2 font-semibold text-fd-muted-foreground text-xs uppercase tracking-wide">
					<FileTextIcon className="size-3.5 shrink-0" />
					<span>{t.instructionsLabel}</span>
					<code className="rounded-md border border-fd-border bg-fd-card px-1.5 py-0.5 font-mono font-normal text-[11px] text-fd-foreground/80 normal-case tracking-normal">
						SKILL.md
					</code>
				</div>
				<div aria-hidden="true" className="h-px flex-1 bg-fd-border" />
				{skill.bodyLines > 0 ? (
					<span className="font-mono text-[11px] text-fd-muted-foreground tabular-nums">
						{t.linesCount(skill.bodyLines)}
					</span>
				) : null}
			</div>
		</div>
	);
}
