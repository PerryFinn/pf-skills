import type { APIRoute } from "astro";
import { createFromSource } from "fumadocs-core/search/server";

import { source } from "@/lib/source";

// Use fumadocs-core's default "multilingual" tokenizer (Intl.Segmenter)
// so CJK/Chinese terms are segmented properly alongside English.
const server = createFromSource(source);

export const GET: APIRoute = () => server.staticGET();
