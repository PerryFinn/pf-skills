import { Toaster } from "@pf-skills/ui/components/sonner";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import {
	createRootRouteWithContext,
	HeadContent,
	Outlet,
	Scripts,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { ThemeProvider } from "next-themes";

import type { orpc } from "@/utils/orpc";

import Header from "../components/header";

import appCss from "../index.css?url";

export interface RouterAppContext {
	orpc: typeof orpc;
	queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterAppContext>()({
	head: () => ({
		meta: [
			{
				charSet: "utf-8",
			},
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1",
			},
			{
				name: "color-scheme",
				content: "light dark",
			},
			{
				title: "pf-skills",
			},
			{
				name: "description",
				content: "pf-skills Web 工作区占位页。",
			},
		],
		links: [
			{
				rel: "stylesheet",
				href: appCss,
			},
		],
	}),

	component: RootDocument,
});

function RootDocument() {
	return (
		<html lang="zh-CN" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body>
				<ThemeProvider
					attribute="class"
					defaultTheme="system"
					disableTransitionOnChange
					enableSystem
				>
					<div className="flex min-h-svh flex-col bg-background text-foreground">
						<Header />
						<main className="flex flex-1 flex-col" id="main-content">
							<Outlet />
						</main>
					</div>
					<Toaster richColors />
					{import.meta.env.DEV ? (
						<>
							<TanStackRouterDevtools position="bottom-left" />
							<ReactQueryDevtools
								buttonPosition="bottom-right"
								position="bottom"
							/>
						</>
					) : null}
				</ThemeProvider>
				<Scripts />
			</body>
		</html>
	);
}
