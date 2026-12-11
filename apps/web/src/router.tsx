import { buttonVariants } from "@pf-skills/ui/components/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyMedia,
	EmptyTitle,
} from "@pf-skills/ui/components/empty";
import {
	createRouter as createTanStackRouter,
	Link,
} from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { ArrowLeft, Compass } from "lucide-react";

import Loader from "./components/loader";
import { routeTree } from "./routeTree.gen";
import { createQueryClient, orpc } from "./utils/orpc";

function NotFoundComponent() {
	return (
		<div className="mx-auto flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
			<Empty className="max-w-md border border-border bg-card">
				<EmptyHeader>
					<EmptyMedia variant="icon">
						<Compass aria-hidden="true" className="size-5" />
					</EmptyMedia>
					<span className="font-mono font-semibold text-muted-foreground text-xs tabular-nums tracking-wider">
						404
					</span>
					<EmptyTitle>
						<h1 className="font-semibold text-base tracking-tight">
							页面不存在
						</h1>
					</EmptyTitle>
					<EmptyDescription>
						你访问的页面不存在或已被移除，请返回首页。
					</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					<Link
						className={buttonVariants({
							className: "gap-1.5",
							size: "default",
							variant: "default",
						})}
						to="/"
					>
						<ArrowLeft aria-hidden="true" className="size-3.5" />
						<span>返回首页</span>
					</Link>
				</EmptyContent>
			</Empty>
		</div>
	);
}

export const getRouter = () => {
	const queryClient = createQueryClient();

	const router = createTanStackRouter({
		routeTree,
		scrollRestoration: true,
		defaultPreloadStaleTime: 0,
		context: { orpc, queryClient },
		defaultPendingComponent: Loader,
		defaultNotFoundComponent: NotFoundComponent,
	});

	setupRouterSsrQueryIntegration({
		router,
		queryClient,
	});

	return router;
};

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
