import { toJsx } from "fumadocs-core/utils/hast-to-jsx";
import { DocsBody } from "fumadocs-ui/layouts/docs/page";
import type { HastNode } from "satteri";
import type { SkillNode, SkillTree } from "@/lib/skills/compile";
import { getMDXComponents } from "./mdx";

const components = getMDXComponents();

type Content = Extract<HastNode, { type: "text" | "element" }>;

export function SkillBody({ tree }: { tree: SkillTree }) {
	function decode(node: SkillNode): Content {
		if (typeof node === "string") {
			return { type: "text", value: node };
		}
		const [tag, children] = node;
		return {
			type: "element",
			...tree.tags[tag],
			children: children.map(decode),
		};
	}

	const root: HastNode = { type: "root", children: tree.children.map(decode) };
	return <DocsBody>{toJsx(root, { components })}</DocsBody>;
}
