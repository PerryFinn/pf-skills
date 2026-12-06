import { ORPCError } from "@orpc/server";
import { getSkillBySlug, listSkillSummaries } from "@pf-skills/skills/catalog";
import {
	skillFilterSchema,
	skillRecordSchema,
	skillSummarySchema,
} from "@pf-skills/skills/schema";
import { z } from "zod";

import { publicProcedure } from "../index";

export const skillsRouter = {
	list: publicProcedure
		.input(skillFilterSchema.optional())
		.output(z.array(skillSummarySchema))
		.handler(({ input }) => listSkillSummaries(input)),

	bySlug: publicProcedure
		.input(
			z.object({
				slug: z.string().trim().min(1),
			})
		)
		.output(skillRecordSchema)
		.handler(({ input }) => {
			const skill = getSkillBySlug(input.slug);
			if (!skill) {
				throw new ORPCError("NOT_FOUND", {
					message: `Skill "${input.slug}" not found`,
				});
			}
			return skill;
		}),
};
