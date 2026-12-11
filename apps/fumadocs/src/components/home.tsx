import { HomeLayout } from "fumadocs-ui/layouts/home";
import { useCallback, useEffect, useRef, useState } from "react";

import { CommandTokens } from "@/components/command-tokens";
import { Provider, type ProviderProps } from "@/components/provider";
import { AlertCircleIcon, CheckIcon, CopyIcon } from "@/components/skill-icons";
import { writeClipboardText } from "@/lib/clipboard";
import { baseOptions } from "@/lib/layout.shared";
import { skillsRoute } from "@/lib/shared";
import type { SkillDirectoryItem } from "@/lib/skill-types";

type CopyStatus = "copied" | "failed" | "idle";

const COPY_FEEDBACK_MS = 2000;

/**
 * The React island of pages in the home layout, the content is passed as children.
 */
export function Home({ children, ...props }: ProviderProps) {
	const options = baseOptions();
	const homeLinks = options.links?.map((item) => ({
		...item,
		on: "all" as const,
	}));

	return (
		<Provider {...props}>
			<HomeLayout {...options} links={homeLinks}>
				{children}
			</HomeLayout>
		</Provider>
	);
}

export function HomeInstallBar({ command }: { command: string }) {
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

		const ok = await writeClipboardText(command);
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
	}, [command]);

	return (
		<div className="flex min-w-0 items-center gap-2.5 rounded-b-[11px] bg-fd-background/85 px-3.5 py-3 sm:gap-3 sm:px-4 dark:bg-fd-background/60">
			<span
				aria-hidden="true"
				className="select-none font-mono font-semibold text-fd-muted-foreground text-xs"
			>
				$
			</span>
			<div className="skill-install-scroll min-w-0 flex-1 overflow-x-auto">
				<code className="block whitespace-nowrap font-mono text-fd-foreground text-xs sm:text-[13px]">
					<CommandTokens command={command} />
				</code>
			</div>
			<span className="skill-copy relative inline-flex shrink-0 items-center">
				<button
					aria-label="复制快速安装命令"
					className="skill-copy-btn inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg border border-fd-border bg-fd-background px-2 text-fd-muted-foreground transition-colors duration-150 hover:bg-fd-accent hover:text-fd-foreground focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
					data-copied={status === "copied" ? "" : undefined}
					data-failed={status === "failed" ? "" : undefined}
					onClick={handleCopy}
					type="button"
				>
					<CopyIcon className="skill-copy-icon-idle size-3.5" />
					<CheckIcon className="skill-copy-icon-ok size-3.5 text-fd-success" />
					<AlertCircleIcon className="skill-copy-icon-err size-3.5 text-fd-error" />
				</button>
				<span className="skill-copy-tip" role="status">
					{announcement}
				</span>
			</span>
		</div>
	);
}

export function HomeSkillsGrid({ skills }: { skills: SkillDirectoryItem[] }) {
	if (skills.length === 0) {
		return (
			<div className="rounded-xl border border-fd-border bg-fd-card/40 px-6 py-10 text-center text-fd-muted-foreground text-sm">
				当前暂无已收录技能，请运行{" "}
				<code className="rounded border border-fd-border bg-fd-background px-1.5 py-0.5 font-mono text-fd-foreground text-xs">
					bun run skills:docs
				</code>{" "}
				同步技能文档。
			</div>
		);
	}

	return (
		<ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
			{skills.map((item) => {
				const isAutoCapable = item.invocationMode === "model-or-explicit";
				return (
					<li className="min-w-0" key={item.slug}>
						<a
							className="group flex h-full flex-col justify-between gap-3 rounded-xl border border-fd-border bg-fd-card/40 p-4 shadow-2xs transition-colors duration-150 hover:border-fd-foreground/25 hover:bg-fd-card focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
							href={item.url}
						>
							<div className="min-w-0">
								<div className="flex items-start justify-between gap-2">
									<h3
										className="min-w-0 flex-1 truncate font-semibold text-[15px] text-fd-foreground leading-snug"
										title={item.displayName}
									>
										{item.displayName}
									</h3>
									<span
										className={
											isAutoCapable
												? "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-fd-foreground/15 bg-fd-accent/70 px-2 py-0.5 font-medium text-[11px] text-fd-foreground leading-4"
												: "inline-flex shrink-0 items-center rounded-full border border-fd-border bg-fd-background px-2 py-0.5 font-medium text-[11px] text-fd-muted-foreground leading-4"
										}
									>
										{isAutoCapable ? (
											<span
												aria-hidden="true"
												className="size-1.5 rounded-full bg-fd-success"
											/>
										) : null}
										{isAutoCapable ? "自动 / 显式" : "仅显式"}
									</span>
								</div>
								<p className="mt-2 line-clamp-2 text-[13px] text-fd-muted-foreground leading-relaxed">
									{item.shortDescription || "查看技能指令与使用说明。"}
								</p>
							</div>

							<div className="mt-auto flex items-center justify-between gap-2 pt-1">
								<code
									className="min-w-0 max-w-full truncate rounded-md border border-fd-border bg-fd-background px-2 py-0.5 font-mono text-[11px] text-fd-muted-foreground transition-colors duration-150 group-hover:text-fd-foreground"
									title={`/${item.slug}`}
								>
									/{item.slug}
								</code>
								<div className="flex shrink-0 items-center gap-2 text-[11px] text-fd-muted-foreground">
									{item.referenceCount > 0 ? (
										<span className="font-mono tabular-nums">
											{item.referenceCount} 篇参考
										</span>
									) : null}
									<span
										aria-hidden="true"
										className="transition-colors duration-150 group-hover:text-fd-foreground"
									>
										→
									</span>
								</div>
							</div>
						</a>
					</li>
				);
			})}
		</ul>
	);
}

export function NotFound(props: ProviderProps) {
	return (
		<Home {...props}>
			<section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
				<p className="font-mono font-semibold text-5xl text-fd-muted-foreground/75 tabular-nums tracking-tight sm:text-6xl">
					404
				</p>
				<h1 className="mt-3 font-semibold text-2xl text-fd-foreground tracking-tight">
					页面未找到
				</h1>
				<p className="mt-2.5 max-w-md text-pretty text-fd-muted-foreground text-sm leading-relaxed">
					你访问的页面可能已移除、更名或路径有误。可以直接前往技能目录查找所需工作流，或返回首页重新导航。
				</p>
				<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
					<a
						className="inline-flex min-h-10 items-center justify-center rounded-lg bg-fd-primary px-4 py-2 font-medium text-fd-primary-foreground text-sm transition-colors duration-150 hover:bg-fd-primary/90 focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
						href={skillsRoute}
					>
						浏览技能目录
					</a>
					<a
						className="inline-flex min-h-10 items-center justify-center rounded-lg border border-fd-border bg-fd-background px-4 py-2 font-medium text-fd-foreground text-sm transition-colors duration-150 hover:bg-fd-accent focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
						href="/"
					>
						返回首页
					</a>
				</div>
			</section>
		</Home>
	);
}
