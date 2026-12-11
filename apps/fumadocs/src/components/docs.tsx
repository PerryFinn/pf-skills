import {
	type SerializedPageTree,
	useFumadocsLoader,
} from "fumadocs-core/source/client";
import type { TOCItemType } from "fumadocs-core/toc";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import {
	DocsDescription,
	DocsPage,
	DocsTitle,
	MarkdownCopyButton,
	ViewOptionsPopover,
} from "fumadocs-ui/layouts/docs/page";

import { Provider, type ProviderProps } from "@/components/provider";
import { SkillDirectory } from "@/components/skill-directory";
import { SkillShowcase } from "@/components/skill-showcase";
import { baseOptions } from "@/lib/layout.shared";
import type { SkillDirectoryItem, SkillPageMeta } from "@/lib/skill-types";

export interface DocsProps extends ProviderProps {
	description?: string;
	githubUrl: string;
	lang?: string;
	markdownUrl: string;
	skill?: SkillPageMeta;
	skillDirectory?: SkillDirectoryItem[];
	title: string;
	toc: TOCItemType[];
	tree: SerializedPageTree;
}

/**
 * The React island of docs pages, the content is passed as children.
 */
export function Docs({
	tree,
	title,
	description,
	lang,
	skill,
	skillDirectory,
	toc,
	markdownUrl,
	githubUrl,
	children,
	...props
}: DocsProps) {
	const data = useFumadocsLoader({ tree });
	const isSkillDirectory = Boolean(
		!skill && skillDirectory && skillDirectory.length > 0
	);
	let pageToc = toc;
	if (skill) {
		pageToc = toc.filter((item) => item.depth <= 3);
	} else if (isSkillDirectory) {
		pageToc = [];
	}
	const isCompactSkill = Boolean(
		skill &&
			skill.bodyChars > 0 &&
			skill.bodyChars < 500 &&
			!skill.hasReferences &&
			skill.headingsCount === 0
	);

	return (
		<Provider {...props}>
			<DocsLayout {...baseOptions()} tree={data.tree}>
				<DocsPage toc={pageToc}>
					{skill ? (
						<>
							<SkillShowcase
								description={description}
								githubUrl={githubUrl}
								lang={lang}
								markdownUrl={markdownUrl}
								skill={skill}
							/>
							<div
								className={
									isCompactSkill
										? "skill-compact-prompt-frame rounded-xl border border-fd-border bg-fd-card/35 px-5 py-4 shadow-2xs sm:px-6 sm:py-5"
										: "skill-doc-content"
								}
							>
								{children}
							</div>
						</>
					) : (
						<>
							<DocsTitle>{title}</DocsTitle>
							<DocsDescription>{description}</DocsDescription>
							<div className="-mt-4 flex flex-row items-center gap-2 border-b pb-6">
								<MarkdownCopyButton markdownUrl={markdownUrl} />
								<ViewOptionsPopover
									githubUrl={githubUrl}
									markdownUrl={markdownUrl}
								/>
							</div>
							{isSkillDirectory && skillDirectory ? (
								<SkillDirectory items={skillDirectory} />
							) : (
								children
							)}
						</>
					)}
				</DocsPage>
			</DocsLayout>
		</Provider>
	);
}
