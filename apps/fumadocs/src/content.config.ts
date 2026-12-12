import { defineCollection } from "astro:content";
import { metaLoader, pageLoader } from "@fumadocs/astro/loaders";
import { skillRecordSchema } from "@pf-skills/skills/schema";
import { z } from "astro/zod";
import { pageSchema } from "fumadocs-core/source/schema";
import { skillLoader } from "./lib/skills/loader";

export const collections = {
	docs: defineCollection({
		loader: pageLoader(),
		schema: pageSchema.extend({
			lang: z.string().optional(),
			sourceFile: z.string().optional(),
		}),
	}),
	meta: defineCollection({ loader: metaLoader() }),
	skills: defineCollection({
		loader: skillLoader,
		schema: skillRecordSchema.extend({ iconDataUri: z.string().optional() }),
	}),
};
