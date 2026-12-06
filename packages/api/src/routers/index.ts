import type { RouterClient } from "@orpc/server";

import { publicProcedure } from "../index";
import { skillsRouter } from "./skills";

export const appRouter = {
	healthCheck: publicProcedure.handler(() => "OK"),
	skills: skillsRouter,
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
