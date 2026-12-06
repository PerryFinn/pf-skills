import { DocsBody } from "fumadocs-ui/layouts/docs/page";
import defaultMdxComponents from "fumadocs-ui/mdx";
import type { MDXComponents } from "mdx/types";

import {
	SkillReference,
	SkillReferenceBody,
} from "@/components/skill-reference";

export function getMDXComponents(components?: MDXComponents) {
	return {
		...defaultMdxComponents,
		SkillReference,
		SkillReferenceBody,
		...components,
	} satisfies MDXComponents;
}

// for the Fumadocs integration, `wrapper` gives the content its prose styles
export default getMDXComponents({ wrapper: DocsBody });
