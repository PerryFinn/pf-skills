import {
	type ChangeEvent,
	type KeyboardEvent,
	type MouseEvent,
	type SVGProps,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";

import { CommandTokens } from "@/components/command-tokens";
import {
	AlertCircleIcon,
	BookOpenIcon,
	CheckIcon,
	CopyIcon,
	FileTextIcon,
	SparklesIcon,
	TerminalIcon,
} from "@/components/skill-icons";
import { writeClipboardText } from "@/lib/clipboard";
import { installCommand } from "@/lib/shared";
import type { SkillDirectoryItem } from "@/lib/skill-types";

type CopyStatus = "copied" | "failed" | "idle";
type InvocationFilter = "all" | SkillDirectoryItem["invocationMode"];
type ViewMode = "cards" | "table";

const COPY_FEEDBACK_MS = 2000;
const WHITESPACE_SPLIT_REGEX = /\s+/;

type LocalIconProps = SVGProps<SVGSVGElement>;

const LOCAL_ICON_BASE: LocalIconProps = {
	fill: "none",
	height: 16,
	stroke: "currentColor",
	strokeLinecap: "round",
	strokeLinejoin: "round",
	strokeWidth: 1.75,
	viewBox: "0 0 24 24",
	width: 16,
};

function SearchIcon(props: LocalIconProps) {
	return (
		<svg aria-hidden="true" {...LOCAL_ICON_BASE} {...props}>
			<circle cx="11" cy="11" r="8" />
			<path d="m21 21-4.3-4.3" />
		</svg>
	);
}

function ClearIcon(props: LocalIconProps) {
	return (
		<svg aria-hidden="true" {...LOCAL_ICON_BASE} {...props}>
			<path d="M18 6 6 18" />
			<path d="m6 6 12 12" />
		</svg>
	);
}

function LayoutGridIcon(props: LocalIconProps) {
	return (
		<svg aria-hidden="true" {...LOCAL_ICON_BASE} {...props}>
			<rect height="7" rx="1" width="7" x="3" y="3" />
			<rect height="7" rx="1" width="7" x="14" y="3" />
			<rect height="7" rx="1" width="7" x="14" y="14" />
			<rect height="7" rx="1" width="7" x="3" y="14" />
		</svg>
	);
}

function TableListIcon(props: LocalIconProps) {
	return (
		<svg aria-hidden="true" {...LOCAL_ICON_BASE} {...props}>
			<path d="M3 6h18" />
			<path d="M3 12h18" />
			<path d="M3 18h18" />
		</svg>
	);
}

function matchesQuery(item: SkillDirectoryItem, tokens: string[]): boolean {
	if (tokens.length === 0) {
		return true;
	}
	const haystack = [
		item.slug,
		item.displayName,
		item.shortDescription,
		item.argumentHint ?? "",
	]
		.join(" ")
		.toLowerCase();

	for (const token of tokens) {
		if (!haystack.includes(token)) {
			return false;
		}
	}
	return true;
}

function InvocationBadge({
	mode,
}: {
	mode: SkillDirectoryItem["invocationMode"];
}) {
	const isAutoCapable = mode === "model-or-explicit";
	return (
		<span
			className={
				isAutoCapable
					? "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-600/25 bg-emerald-500/10 px-2 py-0.5 font-medium text-[11px] text-emerald-700 leading-4 dark:border-emerald-400/25 dark:text-emerald-300"
					: "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-amber-600/25 bg-amber-500/10 px-2 py-0.5 font-medium text-[11px] text-amber-800 leading-4 dark:border-amber-400/25 dark:text-amber-300"
			}
		>
			{isAutoCapable ? (
				<SparklesIcon className="size-3 shrink-0" />
			) : (
				<TerminalIcon className="size-3 shrink-0" />
			)}
			<span>{isAutoCapable ? "自动 / 显式" : "仅显式"}</span>
		</span>
	);
}

function getCopyButtonToneClass(status: CopyStatus): string {
	if (status === "copied") {
		return "border-emerald-600/35 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/35 dark:text-emerald-300";
	}
	if (status === "failed") {
		return "border-red-600/35 bg-red-500/10 text-red-700 dark:border-red-400/35 dark:text-red-300";
	}
	return "border-fd-border bg-fd-background text-fd-muted-foreground hover:border-fd-foreground/25 hover:bg-fd-accent hover:text-fd-foreground";
}

function SkillCopyActionButton({
	item,
	status,
	onCopy,
}: {
	item: SkillDirectoryItem;
	onCopy: (item: SkillDirectoryItem) => void;
	status: CopyStatus;
}) {
	const toneClass = getCopyButtonToneClass(status);
	const handleClick = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			event.stopPropagation();
			onCopy(item);
		},
		[item, onCopy]
	);

	return (
		<button
			aria-label={`复制命令：${item.slug}`}
			className={`inline-flex min-h-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border px-2.5 font-medium text-xs transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2 motion-reduce:transition-none ${toneClass}`}
			data-copy-status={status}
			onClick={handleClick}
			title={item.installCommand}
			type="button"
		>
			<span className="inline-grid place-items-center">
				<span
					aria-hidden={status !== "idle"}
					className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
						status === "idle" ? "visible" : "invisible"
					}`}
				>
					<CopyIcon className="size-3 shrink-0" />
					<span>复制命令</span>
				</span>
				<span
					aria-hidden={status !== "copied"}
					className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
						status === "copied" ? "visible" : "invisible"
					}`}
				>
					<CheckIcon className="size-3 shrink-0" />
					<span>已复制</span>
				</span>
				<span
					aria-hidden={status !== "failed"}
					className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
						status === "failed" ? "visible" : "invisible"
					}`}
				>
					<AlertCircleIcon className="size-3 shrink-0" />
					<span>复制失败</span>
				</span>
			</span>
		</button>
	);
}

function DirectoryInstallBar() {
	const [status, setStatus] = useState<CopyStatus>("idle");
	const [announcement, setAnnouncement] = useState("");
	const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const lastAnnouncementRef = useRef("");

	useEffect(
		() => () => {
			if (timerRef.current !== undefined) {
				clearTimeout(timerRef.current);
			}
		},
		[]
	);

	const handleCopy = useCallback(async () => {
		if (timerRef.current !== undefined) {
			clearTimeout(timerRef.current);
		}
		const ok = await writeClipboardText(installCommand);
		const baseMessage = ok ? "已复制" : "复制失败";
		const nextMessage =
			baseMessage === lastAnnouncementRef.current
				? `${baseMessage}\u00A0`
				: baseMessage;
		lastAnnouncementRef.current = nextMessage;

		setStatus(ok ? "copied" : "failed");
		setAnnouncement(nextMessage);

		timerRef.current = setTimeout(() => {
			setStatus("idle");
			setAnnouncement("");
		}, COPY_FEEDBACK_MS);
	}, []);

	return (
		<div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-fd-border bg-fd-card/55 px-3.5 py-2.5 shadow-2xs sm:gap-3 sm:px-4 sm:py-3">
			<span
				aria-hidden="true"
				className="select-none font-mono font-semibold text-fd-muted-foreground text-xs"
			>
				$
			</span>
			<div className="skill-install-scroll min-w-0 flex-1 overflow-x-auto">
				<code className="block whitespace-nowrap font-mono text-fd-foreground text-xs sm:text-[13px]">
					<CommandTokens command={installCommand} />
				</code>
			</div>
			<span className="skill-copy relative inline-flex shrink-0 items-center">
				<button
					aria-label="复制全量安装命令"
					className="skill-copy-btn inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-fd-border bg-fd-background text-fd-muted-foreground transition-colors duration-150 ease-out hover:bg-fd-accent hover:text-fd-foreground focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2 motion-reduce:transition-none"
					data-copied={status === "copied" ? "" : undefined}
					data-failed={status === "failed" ? "" : undefined}
					onClick={handleCopy}
					type="button"
				>
					<CopyIcon className="skill-copy-icon-idle size-3.5" />
					<CheckIcon className="skill-copy-icon-ok size-3.5 text-emerald-600 dark:text-emerald-400" />
					<AlertCircleIcon className="skill-copy-icon-err size-3.5 text-red-600 dark:text-red-400" />
				</button>
				<span className="skill-copy-tip" role="status">
					{announcement}
				</span>
			</span>
		</div>
	);
}

function SkillCardsGrid({
	items,
	copyStatuses,
	onCopySkill,
}: {
	copyStatuses: Record<string, CopyStatus>;
	items: SkillDirectoryItem[];
	onCopySkill: (item: SkillDirectoryItem) => void;
}) {
	return (
		<ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
			{items.map((item) => (
				<li className="min-w-0" key={item.slug}>
					<article className="group relative flex h-full flex-col justify-between gap-3.5 rounded-xl border border-fd-border bg-fd-card/45 p-4 shadow-2xs transition-colors duration-150 ease-out hover:border-fd-foreground/25 hover:bg-fd-card motion-reduce:transition-none">
						<div className="min-w-0">
							<div className="flex items-start justify-between gap-2.5">
								<div className="min-w-0 flex-1">
									<h2 className="min-w-0 font-semibold text-[15px] text-fd-foreground leading-snug tracking-tight">
										<a
											className="inline-flex max-w-full items-center gap-2 rounded-sm transition-colors duration-150 ease-out after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2 group-hover:text-fd-primary motion-reduce:transition-none"
											href={item.url}
										>
											{item.brandColor ? (
												<span
													aria-hidden="true"
													className="size-2 shrink-0 rounded-full"
													style={{ backgroundColor: item.brandColor }}
												/>
											) : null}
											<span className="truncate" title={item.displayName}>
												{item.displayName}
											</span>
										</a>
									</h2>
									<div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 font-mono text-xs">
										<code className="max-w-full truncate text-fd-muted-foreground">
											/{item.slug}
										</code>
										{item.argumentHint ? (
											<code className="rounded border border-fd-border bg-fd-background px-1.5 py-0.5 text-[11px] text-fd-muted-foreground">
												{item.argumentHint}
											</code>
										) : null}
									</div>
								</div>

								<InvocationBadge mode={item.invocationMode} />
							</div>

							<p className="mt-2.5 line-clamp-2 text-[13.5px] text-fd-muted-foreground leading-relaxed">
								{item.shortDescription}
							</p>
						</div>

						<div className="mt-auto flex items-center justify-between gap-2 border-fd-border/70 border-t pt-3">
							<div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-fd-muted-foreground text-xs">
								<span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
									<FileTextIcon className="size-3.5 shrink-0" />
									<span>{item.fileCount} 个文件</span>
								</span>
								{item.referenceCount > 0 ? (
									<span className="inline-flex items-center gap-1 whitespace-nowrap text-fd-foreground/80 tabular-nums">
										<BookOpenIcon className="size-3.5 shrink-0 text-fd-muted-foreground" />
										<span>{item.referenceCount} 篇参考文档</span>
									</span>
								) : null}
							</div>

							<div className="relative z-10 shrink-0">
								<SkillCopyActionButton
									item={item}
									onCopy={onCopySkill}
									status={copyStatuses[item.slug] ?? "idle"}
								/>
							</div>
						</div>
					</article>
				</li>
			))}
		</ul>
	);
}

function SkillDirectoryTable({
	items,
	copyStatuses,
	onCopySkill,
}: {
	copyStatuses: Record<string, CopyStatus>;
	items: SkillDirectoryItem[];
	onCopySkill: (item: SkillDirectoryItem) => void;
}) {
	return (
		<section
			aria-label="技能目录表格"
			className="overflow-x-auto rounded-xl border border-fd-border bg-fd-card/35 shadow-2xs"
		>
			<table className="w-full min-w-[44rem] border-collapse text-left text-sm">
				<caption className="sr-only">Agent Skills 目录表格</caption>
				<thead>
					<tr className="border-fd-border border-b bg-fd-card/80 text-fd-muted-foreground text-xs">
						<th
							className="whitespace-nowrap px-4 py-2.5 font-medium"
							scope="col"
						>
							技能
						</th>
						<th
							className="whitespace-nowrap px-3 py-2.5 font-medium"
							scope="col"
						>
							触发策略
						</th>
						<th className="px-3 py-2.5 font-medium" scope="col">
							简介
						</th>
						<th
							className="whitespace-nowrap px-3 py-2.5 font-medium"
							scope="col"
						>
							文件 / 参考
						</th>
						<th
							className="whitespace-nowrap px-4 py-2.5 text-right font-medium"
							scope="col"
						>
							安装命令
						</th>
					</tr>
				</thead>
				<tbody className="divide-y divide-fd-border/70">
					{items.map((item) => (
						<tr
							className="transition-colors duration-150 ease-out hover:bg-fd-accent/40 motion-reduce:transition-none"
							key={item.slug}
						>
							<th className="px-4 py-3 align-top font-normal" scope="row">
								<a
									className="inline-flex items-center gap-1.5 whitespace-nowrap font-semibold text-fd-foreground text-sm underline-offset-4 transition-colors duration-150 ease-out hover:text-fd-primary hover:underline focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2 motion-reduce:transition-none"
									href={item.url}
								>
									{item.brandColor ? (
										<span
											aria-hidden="true"
											className="size-2 shrink-0 rounded-full"
											style={{ backgroundColor: item.brandColor }}
										/>
									) : null}
									<span>{item.displayName}</span>
								</a>
								<div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-fd-muted-foreground">
									<span>/{item.slug}</span>
									{item.argumentHint ? (
										<code className="rounded border border-fd-border bg-fd-background px-1 py-0.5 text-[10px]">
											{item.argumentHint}
										</code>
									) : null}
								</div>
							</th>
							<td className="whitespace-nowrap px-3 py-3 align-top">
								<InvocationBadge mode={item.invocationMode} />
							</td>
							<td className="min-w-[14rem] px-3 py-3 align-top text-[13px] text-fd-muted-foreground leading-relaxed">
								{item.shortDescription}
							</td>
							<td className="whitespace-nowrap px-3 py-3 align-top text-fd-muted-foreground text-xs tabular-nums">
								<div className="flex flex-col gap-0.5">
									<span>{item.fileCount} 个文件</span>
									{item.referenceCount > 0 ? (
										<span className="text-fd-foreground/85">
											{item.referenceCount} 篇参考文档
										</span>
									) : (
										<span className="text-fd-muted-foreground/65">
											无参考文档
										</span>
									)}
								</div>
							</td>
							<td className="whitespace-nowrap px-4 py-3 text-right align-top">
								<SkillCopyActionButton
									item={item}
									onCopy={onCopySkill}
									status={copyStatuses[item.slug] ?? "idle"}
								/>
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</section>
	);
}

export interface SkillDirectoryProps {
	items: SkillDirectoryItem[];
}

export function SkillDirectory({ items }: SkillDirectoryProps) {
	const searchInputId = useId();
	const searchInputRef = useRef<HTMLInputElement>(null);

	const [query, setQuery] = useState("");
	const [invocationFilter, setInvocationFilter] =
		useState<InvocationFilter>("all");
	const [onlyWithReferences, setOnlyWithReferences] = useState(false);
	const [viewMode, setViewMode] = useState<ViewMode>("cards");

	const [copyStatuses, setCopyStatuses] = useState<Record<string, CopyStatus>>(
		{}
	);
	const [copyAnnouncement, setCopyAnnouncement] = useState("");
	const copyTimersRef = useRef(
		new Map<string, ReturnType<typeof setTimeout>>()
	);
	const lastCopyAnnouncementRef = useRef("");

	useEffect(() => {
		const timers = copyTimersRef.current;
		return () => {
			for (const timer of timers.values()) {
				clearTimeout(timer);
			}
			timers.clear();
		};
	}, []);

	const counts = useMemo(() => {
		let autoCount = 0;
		let explicitCount = 0;
		let referencesCount = 0;
		for (const item of items) {
			if (item.invocationMode === "model-or-explicit") {
				autoCount += 1;
			} else {
				explicitCount += 1;
			}
			if (item.hasReferences) {
				referencesCount += 1;
			}
		}
		return {
			all: items.length,
			auto: autoCount,
			explicit: explicitCount,
			references: referencesCount,
		};
	}, [items]);

	const trimmedQuery = query.trim();
	const queryTokens = useMemo(
		() =>
			trimmedQuery
				? trimmedQuery.toLowerCase().split(WHITESPACE_SPLIT_REGEX)
				: [],
		[trimmedQuery]
	);

	const filteredItems = useMemo(() => {
		const result: SkillDirectoryItem[] = [];
		for (const item of items) {
			if (
				invocationFilter !== "all" &&
				item.invocationMode !== invocationFilter
			) {
				continue;
			}
			if (onlyWithReferences && !item.hasReferences) {
				continue;
			}
			if (!matchesQuery(item, queryTokens)) {
				continue;
			}
			result.push(item);
		}
		return result;
	}, [items, invocationFilter, onlyWithReferences, queryTokens]);

	const hasActiveFilters =
		trimmedQuery.length > 0 || invocationFilter !== "all" || onlyWithReferences;

	const handleQueryChange = useCallback(
		(event: ChangeEvent<HTMLInputElement>) => {
			setQuery(event.target.value);
		},
		[]
	);

	const handleSelectCardsView = useCallback(() => {
		setViewMode("cards");
	}, []);

	const handleSelectTableView = useCallback(() => {
		setViewMode("table");
	}, []);

	const handleToggleReferences = useCallback(() => {
		setOnlyWithReferences((prev) => !prev);
	}, []);

	const handleInvocationFilterClick = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const nextFilter = event.currentTarget.dataset.invocationFilter;
			if (
				nextFilter === "all" ||
				nextFilter === "model-or-explicit" ||
				nextFilter === "explicit-only"
			) {
				setInvocationFilter(nextFilter);
			}
		},
		[]
	);

	const handleClearQuery = useCallback(() => {
		setQuery("");
		searchInputRef.current?.focus();
	}, []);

	const handleResetFilters = useCallback(() => {
		setQuery("");
		setInvocationFilter("all");
		setOnlyWithReferences(false);
		searchInputRef.current?.focus();
	}, []);

	const handleSearchKeyDown = useCallback(
		(event: KeyboardEvent<HTMLInputElement>) => {
			if (
				event.key === "Escape" &&
				!event.nativeEvent.isComposing &&
				query.length > 0
			) {
				event.preventDefault();
				setQuery("");
			}
		},
		[query]
	);

	const handleCopySkill = useCallback(async (item: SkillDirectoryItem) => {
		const existingTimer = copyTimersRef.current.get(item.slug);
		if (existingTimer !== undefined) {
			clearTimeout(existingTimer);
		}

		const ok = await writeClipboardText(item.installCommand);
		const nextStatus: CopyStatus = ok ? "copied" : "failed";
		setCopyStatuses((prev) => ({ ...prev, [item.slug]: nextStatus }));

		const baseMessage = ok
			? `已复制 ${item.slug} 安装命令`
			: `复制 ${item.slug} 安装命令失败`;
		const nextMessage =
			baseMessage === lastCopyAnnouncementRef.current
				? `${baseMessage}\u00A0`
				: baseMessage;
		lastCopyAnnouncementRef.current = nextMessage;
		setCopyAnnouncement(nextMessage);

		const timer = setTimeout(() => {
			copyTimersRef.current.delete(item.slug);
			setCopyStatuses((prev) => {
				if (!(item.slug in prev)) {
					return prev;
				}
				const next = { ...prev };
				delete next[item.slug];
				return next;
			});
		}, COPY_FEEDBACK_MS);
		copyTimersRef.current.set(item.slug, timer);
	}, []);

	const invocationOptions: {
		count: number;
		label: string;
		value: InvocationFilter;
	}[] = [
		{ value: "all", label: "全部", count: counts.all },
		{ value: "model-or-explicit", label: "自动 / 显式", count: counts.auto },
		{ value: "explicit-only", label: "仅显式", count: counts.explicit },
	];

	return (
		<section
			aria-label="技能交互目录"
			className="not-prose mt-5 flex flex-col gap-4"
		>
			<DirectoryInstallBar />

			{/* Filter & View Toolbar */}
			<div className="flex flex-col gap-2.5 rounded-xl border border-fd-border bg-fd-card/35 p-3 shadow-2xs sm:gap-3 sm:p-3.5">
				<div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
					<div className="relative min-w-0 flex-1">
						<label className="sr-only" htmlFor={searchInputId}>
							搜索技能
						</label>
						<SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fd-muted-foreground" />
						<input
							autoComplete="off"
							className="h-9 w-full rounded-lg border border-fd-border bg-fd-background pr-9 pl-9 text-fd-foreground text-sm placeholder:text-fd-muted-foreground/80 focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-1 [&::-webkit-search-cancel-button]:hidden"
							id={searchInputId}
							onChange={handleQueryChange}
							onKeyDown={handleSearchKeyDown}
							placeholder="搜索技能名称、标识、参数或简介…"
							ref={searchInputRef}
							spellCheck={false}
							type="search"
							value={query}
						/>
						{query.length > 0 ? (
							<button
								aria-label="清空搜索关键词"
								className="absolute top-1/2 right-1.5 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-fd-muted-foreground transition-colors duration-150 ease-out hover:bg-fd-accent hover:text-fd-foreground focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-1 motion-reduce:transition-none"
								onClick={handleClearQuery}
								type="button"
							>
								<ClearIcon className="size-3.5" />
							</button>
						) : null}
					</div>

					<fieldset className="inline-flex shrink-0 self-start rounded-lg border border-fd-border bg-fd-secondary/60 p-0.5 sm:self-auto">
						<legend className="sr-only">切换展示视图</legend>
						<button
							aria-pressed={viewMode === "cards"}
							className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 font-medium text-xs focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-1 ${
								viewMode === "cards"
									? "bg-fd-background text-fd-foreground shadow-2xs"
									: "text-fd-muted-foreground hover:text-fd-foreground"
							}`}
							onClick={handleSelectCardsView}
							type="button"
						>
							<LayoutGridIcon className="size-3.5 shrink-0" />
							<span>卡片</span>
						</button>
						<button
							aria-pressed={viewMode === "table"}
							className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 font-medium text-xs focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-1 ${
								viewMode === "table"
									? "bg-fd-background text-fd-foreground shadow-2xs"
									: "text-fd-muted-foreground hover:text-fd-foreground"
							}`}
							onClick={handleSelectTableView}
							type="button"
						>
							<TableListIcon className="size-3.5 shrink-0" />
							<span>表格</span>
						</button>
					</fieldset>
				</div>

				<div className="flex flex-wrap items-center justify-between gap-2.5">
					<div className="flex flex-wrap items-center gap-2">
						<fieldset className="inline-flex max-w-full flex-wrap items-center rounded-lg border border-fd-border bg-fd-secondary/60 p-0.5">
							<legend className="sr-only">按触发策略筛选</legend>
							{invocationOptions.map((option) => {
								const isActive = invocationFilter === option.value;
								return (
									<button
										aria-pressed={isActive}
										className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 font-medium text-xs focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-1 ${
											isActive
												? "bg-fd-background text-fd-foreground shadow-2xs"
												: "text-fd-muted-foreground hover:text-fd-foreground"
										}`}
										data-invocation-filter={option.value}
										key={option.value}
										onClick={handleInvocationFilterClick}
										type="button"
									>
										<span>{option.label}</span>
										<span
											className={`font-mono text-[11px] tabular-nums ${
												isActive
													? "text-fd-foreground/75"
													: "text-fd-muted-foreground/80"
											}`}
										>
											{option.count}
										</span>
									</button>
								);
							})}
						</fieldset>

						<button
							aria-pressed={onlyWithReferences}
							className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 font-medium text-xs focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-1 ${
								onlyWithReferences
									? "border-fd-foreground/30 bg-fd-accent text-fd-foreground"
									: "border-fd-border bg-fd-background text-fd-muted-foreground hover:bg-fd-accent/50 hover:text-fd-foreground"
							}`}
							onClick={handleToggleReferences}
							type="button"
						>
							<BookOpenIcon className="size-3.5 shrink-0" />
							<span>仅看含参考文档</span>
							<span className="font-mono text-[11px] tabular-nums opacity-80">
								{counts.references}
							</span>
						</button>
					</div>

					<div className="flex items-center gap-2.5 text-fd-muted-foreground text-xs">
						<span>
							显示{" "}
							<span className="inline-block min-w-[2ch] text-right font-medium font-mono text-fd-foreground tabular-nums">
								{filteredItems.length}
							</span>{" "}
							/ <span className="font-mono tabular-nums">{items.length}</span>{" "}
							个技能
						</span>
						{hasActiveFilters ? (
							<button
								className="cursor-pointer rounded-md px-1.5 py-0.5 font-medium text-fd-foreground underline-offset-4 hover:bg-fd-accent hover:underline focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-1"
								onClick={handleResetFilters}
								type="button"
							>
								清空筛选
							</button>
						) : null}
					</div>
				</div>
			</div>

			{/* Results Area */}
			{filteredItems.length === 0 ? (
				<div className="flex flex-col items-center justify-center rounded-xl border border-fd-border border-dashed bg-fd-card/30 px-6 py-12 text-center">
					<div className="flex size-10 items-center justify-center rounded-full border border-fd-border bg-fd-background text-fd-muted-foreground">
						<SearchIcon className="size-4" />
					</div>
					<p className="mt-3 font-medium text-fd-foreground text-sm">
						没有匹配的技能
					</p>
					<p className="mt-1 max-w-md text-pretty text-fd-muted-foreground text-xs leading-relaxed">
						{trimmedQuery
							? `未找到与「${trimmedQuery}」匹配的技能，可尝试缩短关键词或放宽触发策略与参考文档条件。`
							: "当前筛选条件下没有符合的技能，可清空筛选查看全部收录技能。"}
					</p>
					<button
						className="mt-4 inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg bg-fd-primary px-4 py-1.5 font-medium text-fd-primary-foreground text-xs transition-colors duration-150 ease-out hover:bg-fd-primary/90 focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2 motion-reduce:transition-none"
						onClick={handleResetFilters}
						type="button"
					>
						清空筛选
					</button>
				</div>
			) : null}

			{filteredItems.length > 0 && viewMode === "cards" ? (
				<SkillCardsGrid
					copyStatuses={copyStatuses}
					items={filteredItems}
					onCopySkill={handleCopySkill}
				/>
			) : null}

			{filteredItems.length > 0 && viewMode === "table" ? (
				<SkillDirectoryTable
					copyStatuses={copyStatuses}
					items={filteredItems}
					onCopySkill={handleCopySkill}
				/>
			) : null}

			<span className="sr-only" role="status">
				{copyAnnouncement}
			</span>
		</section>
	);
}
