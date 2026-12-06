import type { Context as ApiContext } from "@pf-skills/api/context";

export function createContext(_options: { req: Request }): Promise<ApiContext> {
	return Promise.resolve({});
}

export type Context = Awaited<ReturnType<typeof createContext>>;
