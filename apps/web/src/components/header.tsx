import { Button, buttonVariants } from "@pf-skills/ui/components/button";
import { Link } from "@tanstack/react-router";
import { Moon, Sun, Terminal } from "lucide-react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useState } from "react";

const GITHUB_REPO_URL = "https://github.com/PerryFinn/pf-skills";

function getThemeButtonLabel(mounted: boolean, isDark: boolean): string {
	if (!mounted) {
		return "切换颜色主题";
	}
	return isDark ? "切换为浅色模式" : "切换为深色模式";
}

function ThemeToggleIcon({
	mounted,
	isDark,
}: {
	isDark: boolean;
	mounted: boolean;
}) {
	if (!mounted) {
		return <span aria-hidden="true" className="size-4" />;
	}
	if (isDark) {
		return <Sun aria-hidden="true" className="size-4" />;
	}
	return <Moon aria-hidden="true" className="size-4" />;
}

export default function Header() {
	const { resolvedTheme, systemTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
	}, []);

	const isDark = mounted && resolvedTheme === "dark";

	const handleToggleTheme = useCallback(() => {
		const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
		setTheme(nextTheme === systemTheme ? "system" : nextTheme);
	}, [resolvedTheme, setTheme, systemTheme]);

	return (
		<header className="sticky top-0 z-30 border-border/80 border-b bg-background/85 backdrop-blur-sm">
			<div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
				<nav aria-label="主导航">
					<Link
						className="inline-flex items-center gap-2 text-foreground outline-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
						to="/"
					>
						<span className="flex size-7 shrink-0 items-center justify-center border border-border bg-primary text-primary-foreground">
							<Terminal aria-hidden="true" className="size-3.5" />
						</span>
						<span className="font-mono font-semibold text-sm tracking-tight">
							pf-skills
						</span>
					</Link>
				</nav>

				<div className="flex items-center gap-2">
					<a
						className={buttonVariants({
							className: "h-8 px-2.5",
							size: "sm",
							variant: "outline",
						})}
						href={GITHUB_REPO_URL}
						rel="noopener noreferrer"
						target="_blank"
					>
						GitHub
					</a>
					<Button
						aria-label={getThemeButtonLabel(mounted, isDark)}
						onClick={handleToggleTheme}
						size="icon"
						type="button"
						variant="outline"
					>
						<ThemeToggleIcon isDark={isDark} mounted={mounted} />
					</Button>
				</div>
			</div>
		</header>
	);
}
