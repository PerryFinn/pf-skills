import type { HTMLAttributes, ReactNode } from "react";

import {
	ChevronDownIcon,
	ExternalLinkIcon,
	FileCodeIcon,
} from "@/components/skill-icons";
import { getSkillCopyStrings } from "@/lib/skill-types";

export interface SkillReferenceProps {
	children?: ReactNode;
	githubUrl: string;
	id: string;
	lang?: string;
	sourcePath: string;
}

export interface SkillReferenceBodyProps {
	children?: ReactNode;
	id: string;
}

type InvokerButtonProps = HTMLAttributes<HTMLButtonElement> & {
	command?: string;
	commandfor?: string;
};

export function SkillReference({
	id,
	sourcePath,
	githubUrl,
	lang,
	children,
}: SkillReferenceProps) {
	const t = getSkillCopyStrings(lang);
	const bodyId = `${id}-body`;
	const invokerAttrs: InvokerButtonProps = {
		command: "--toggle-ref",
		commandfor: bodyId,
	};

	return (
		<section
			className="skill-ref-card my-6 overflow-hidden rounded-xl border border-fd-border bg-fd-background shadow-2xs"
			id={id}
		>
			<div className="skill-ref-chrome not-prose flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-fd-border/75 border-b bg-fd-card/70 px-4 py-2.5 sm:px-5">
				<div className="flex min-w-0 items-center gap-2 text-fd-muted-foreground text-xs">
					<FileCodeIcon className="size-3.5 shrink-0 text-fd-muted-foreground/80" />
					<code className="break-all font-mono text-[12px] text-fd-foreground/85">
						{sourcePath}
					</code>
				</div>
				<div className="flex shrink-0 items-center gap-2">
					<a
						className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-medium text-fd-muted-foreground text-xs transition-colors duration-150 hover:bg-fd-accent hover:text-fd-foreground focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
						href={githubUrl}
						rel="noopener noreferrer"
						target="_blank"
					>
						<span>{t.viewSourceFile}</span>
						<ExternalLinkIcon className="size-3" />
					</a>
					<button
						{...invokerAttrs}
						aria-controls={bodyId}
						aria-expanded="true"
						className="skill-ref-toggle inline-flex min-h-7 min-w-24 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-md border border-fd-border bg-fd-background/80 px-2.5 py-1 font-medium text-fd-muted-foreground text-xs transition-colors duration-150 hover:bg-fd-accent hover:text-fd-foreground focus-visible:outline-2 focus-visible:outline-fd-ring focus-visible:outline-offset-2"
						type="button"
					>
						<ChevronDownIcon className="skill-ref-chevron size-3.5 shrink-0" />
						<span className="skill-ref-label-collapse">{t.collapseRef}</span>
						<span className="skill-ref-label-expand">{t.expandRef}</span>
					</button>
				</div>
			</div>
			<div className="skill-ref-content">{children}</div>
		</section>
	);
}

export function SkillReferenceBody({ id, children }: SkillReferenceBodyProps) {
	return (
		<div className="skill-ref-body" id={id}>
			<div className="skill-ref-body-inner px-4 pt-1 pb-5 sm:px-5 sm:pb-6">
				{children}
			</div>
		</div>
	);
}
