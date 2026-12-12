import { applySatteriPreset } from "@fumadocs/satteri/preset";
import { remarkLlms } from "@fumadocs/satteri/remark-llms";
import {
	type Data,
	type HastNode,
	type HastParentContent,
	mdxToHast,
} from "satteri";

const preset = applySatteriPreset({
	features: { frontmatter: false, smartPunctuation: true },
	remarkImageOptions: false,
	rehypeTocOptions: { exportToc: { as: "data" } },
	mdastPlugins: [remarkLlms({ as: "", output: "string" })],
})("bundler");

type Tag = Pick<
	Extract<HastNode, { type: "element" }>,
	"tagName" | "properties"
>;
export type SkillNode = string | [tag: number, children: SkillNode[]];

export interface SkillTree {
	children: SkillNode[];
	tags: Tag[];
}

const skillComponents = new Set([
	"SkillReference",
	"SkillReferenceBody",
	"CodeBlockTabs",
	"CodeBlockTabsList",
	"CodeBlockTabsTrigger",
	"CodeBlockTab",
]);

// Only the site's reference wrappers and Fumadocs code tabs produce JSX.
function getTag(node: HastParentContent): Tag {
	if (node.type === "element") {
		return { tagName: node.tagName, properties: node.properties };
	}
	if (!(node.name && skillComponents.has(node.name))) {
		throw new Error(
			`Unexpected component ${node.name ?? "Fragment"} in skill Markdown`
		);
	}
	const properties: Tag["properties"] = {};
	for (const attribute of node.attributes) {
		if (
			attribute.type !== "mdxJsxAttribute" ||
			(attribute.value !== null && typeof attribute.value === "object")
		) {
			throw new Error("Unexpected expression in skill Markdown");
		}
		properties[attribute.name] = attribute.value ?? true;
	}
	return { tagName: node.name, properties };
}

// Share repeated tags and highlight styles across the page. Positions stay on the server.
function compactTree(root: HastNode): SkillTree {
	if (root.type !== "root") {
		throw new Error("Expected a skill Markdown root");
	}
	const tags: Tag[] = [];
	const indexes = new Map<string, number>();

	function encode(node: Exclude<HastNode, { type: "root" }>): SkillNode {
		if (node.type === "text") {
			return node.value;
		}
		if (!("children" in node)) {
			throw new Error(`Unexpected ${node.type} in skill Markdown`);
		}
		const tag = getTag(node);
		const key = JSON.stringify(tag);
		let index = indexes.get(key);
		if (index === undefined) {
			index = tags.length;
			indexes.set(key, index);
			tags.push(tag);
		}
		return [index, node.children.map(encode)];
	}

	return { children: root.children.map(encode), tags };
}

export async function compileSkillPage(markdown: string) {
	const data: Data = {};
	const tree = await mdxToHast(markdown, { ...(await preset), data });
	if (!(data.rehypeToc && data.structuredData) || data.markdown === undefined) {
		throw new Error("Missing Fumadocs metadata for skill page");
	}
	return {
		tree: compactTree(tree),
		toc: data.rehypeToc,
		structuredData: data.structuredData,
		markdown: data.markdown,
	};
}
