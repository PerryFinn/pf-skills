import { navigate } from "astro:transitions/client";
import { RootProvider } from "fumadocs-ui/provider/astro";
import type { ReactNode } from "react";

import SearchDialog from "@/components/search";

export interface ProviderProps {
	children?: ReactNode;
	/** `Astro.params` */
	params: Record<string, string | undefined>;
	/** `Astro.url.pathname` */
	pathname: string;
}

export function Provider({ pathname, params, children }: ProviderProps) {
	return (
		<RootProvider
			navigate={navigate}
			params={params}
			pathname={pathname}
			search={{ SearchDialog }}
		>
			{children}
		</RootProvider>
	);
}
