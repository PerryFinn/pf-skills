import { defineCollection } from "astro:content";
import { metaLoader, pageLoader } from "@fumadocs/astro/loaders";
import { z } from "astro/zod";
import { pageSchema } from "fumadocs-core/source/schema";

const skillFileSchema = z.object({
	path: z.string(),
	kind: z.enum(["skill", "openai-config", "reference", "asset", "extra"]),
	size: z.number().int().nonnegative(),
});

const skillReferenceSchema = z.object({
	path: z.string(),
	slug: z.string(),
	title: z.string(),
});

const skillPageMetaSchema = z.object({
	slug: z.string(),
	displayName: z.string(),
	namespace: z.enum(["pf", "general"]),
	invocationMode: z.enum(["explicit-only", "model-or-explicit"]),
	disableModelInvocation: z.boolean(),
	argumentHint: z.string().optional(),
	defaultPrompt: z.string().optional(),
	brandColor: z.string().optional(),
	iconDataUri: z.string().optional(),
	installCommand: z.string(),
	hasReferences: z.boolean(),
	hasAssets: z.boolean(),
	fileCount: z.number().int().nonnegative(),
	bodyLines: z.number().int().nonnegative(),
	bodyChars: z.number().int().nonnegative(),
	headingsCount: z.number().int().nonnegative(),
	files: z.array(skillFileSchema),
	references: z.array(skillReferenceSchema),
});

export const collections = {
	docs: defineCollection({
		loader: pageLoader(),
		schema: pageSchema.extend({
			lang: z.string().optional(),
			sourceFile: z.string().optional(),
			skill: skillPageMetaSchema.optional(),
		}),
	}),
	meta: defineCollection({ loader: metaLoader() }),
};
