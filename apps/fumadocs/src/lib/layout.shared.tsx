import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";

import { appName, docsRoute, gitConfig, skillsRoute } from "./shared";

export function baseOptions(): BaseLayoutProps {
	return {
		nav: {
			title: (
				<span className="inline-flex items-center gap-2 font-mono font-semibold text-fd-foreground text-sm tracking-tight">
					<span
						aria-hidden="true"
						className="inline-flex size-5 items-center justify-center rounded-md bg-fd-primary font-bold text-[11px] text-fd-primary-foreground leading-none"
					>
						pf
					</span>
					<span>{appName}</span>
				</span>
			),
		},
		links: [
			{
				on: "nav",
				text: "快速开始",
				url: docsRoute,
			},
			{
				on: "nav",
				text: "技能目录",
				url: skillsRoute,
			},
		],
		githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
	};
}
