import { buttonVariants } from "@pf-skills/ui/components/button";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Terminal } from "lucide-react";

const GITHUB_REPO_URL = "https://github.com/PerryFinn/pf-skills";
const INSTALL_COMMAND = "npx skills add PerryFinn/pf-skills";

export const Route = createFileRoute("/")({
	component: HomeComponent,
});

function HomeComponent() {
	return (
		<div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16 sm:px-6">
			<section className="space-y-6 border border-border bg-card p-6 sm:p-8">
				<div className="space-y-2">
					<div className="inline-flex items-center gap-2 font-mono text-muted-foreground text-xs">
						<Terminal aria-hidden="true" className="size-3.5" />
						<span>apps/web</span>
					</div>
					<h1 className="font-semibold text-foreground text-xl tracking-tight sm:text-2xl">
						pf-skills
					</h1>
					<p className="text-muted-foreground text-sm/relaxed">
						当前 Web 应用为预留占位页，技能目录与完整使用说明请以文档站（
						<code className="bg-muted px-1 py-0.5 font-mono text-foreground text-xs">
							apps/fumadocs
						</code>
						）和仓库根目录{" "}
						<code className="bg-muted px-1 py-0.5 font-mono text-foreground text-xs">
							skills/
						</code>{" "}
						为准。
					</p>
				</div>

				<div className="flex items-center gap-2 border border-border bg-muted/40 px-3 py-2 font-mono text-xs">
					<span
						aria-hidden="true"
						className="select-none font-semibold text-muted-foreground"
					>
						$
					</span>
					<code className="overflow-x-auto whitespace-nowrap text-foreground">
						{INSTALL_COMMAND}
					</code>
				</div>

				<div>
					<a
						className={buttonVariants({
							className: "gap-1.5",
							size: "sm",
							variant: "outline",
						})}
						href={GITHUB_REPO_URL}
						rel="noopener noreferrer"
						target="_blank"
					>
						<span>在 GitHub 查看仓库</span>
						<ExternalLink aria-hidden="true" className="size-3.5" />
					</a>
				</div>
			</section>
		</div>
	);
}
