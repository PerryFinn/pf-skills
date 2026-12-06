import { describe, expect, test } from "bun:test";

import {
	extractHeadings,
	extractRelativeLinks,
	parseOpenAiYaml,
	parseSkillMarkdown,
	splitFrontmatter,
} from "../src/parser";

describe("parser", () => {
	test("splits valid YAML frontmatter with LF and CRLF line endings", () => {
		const raw =
			"---\r\nname: demo-skill\r\ndescription: Demo description\r\n---\r\n\r\n# Demo\r\n\r\nBody text.";
		const split = splitFrontmatter(raw);

		expect(split.ok).toBe(true);
		if (split.ok) {
			expect(split.frontmatterRaw).toContain("name: demo-skill");
			expect(split.body.trim()).toBe(
				"# Demo\n\nBody text.".replace(/\n/g, "\r\n")
			);
			expect(split.bodyStartLine).toBe(5);
		}
	});

	test("reports missing or unclosed frontmatter", () => {
		const missing = splitFrontmatter("# Just markdown");
		expect(missing.ok).toBe(false);

		const unclosed = splitFrontmatter("---\nname: broken\n# Still open");
		expect(unclosed.ok).toBe(false);
	});

	test("extracts headings with duplicate slugs and skips fenced blocks", () => {
		const md = [
			"# 标题",
			"```md",
			"# Fake Heading",
			"```",
			"## 执行流程",
			"## 执行流程",
			"### `code` & [Link](./ref.md)",
		].join("\n");

		const headings = extractHeadings(md);
		expect(headings).toEqual([
			{ depth: 1, text: "标题", slug: "标题" },
			{ depth: 2, text: "执行流程", slug: "执行流程" },
			{ depth: 2, text: "执行流程", slug: "执行流程-1" },
			{ depth: 3, text: "`code` & Link", slug: "code--link" },
		]);
	});

	test("extracts relative links while ignoring external URLs and code spans", () => {
		const md = [
			"Read [Spec](references/spec.md#section-1).",
			"Skip `[fake](references/missing.md)` and [web](https://example.com).",
			"```md",
			"[in-fence](references/ignored.md)",
			"```",
			"Self anchor [top](#overview).",
		].join("\n");

		const links = extractRelativeLinks(md, 10);
		expect(links).toEqual([
			{
				href: "references/spec.md#section-1",
				target: "references/spec.md",
				anchor: "section-1",
				line: 10,
				isImage: false,
			},
			{
				href: "#overview",
				target: "",
				anchor: "overview",
				line: 15,
				isImage: false,
			},
		]);
	});

	test("parses SKILL.md and agents/openai.yaml schemas cleanly", () => {
		const skill = parseSkillMarkdown(
			[
				"---",
				"name: sample-skill",
				"description: Sample summary",
				"disable-model-invocation: true",
				"argument-hint: '[mode=fast]'",
				"---",
				"",
				"# Sample Skill",
				"",
				"See [guide](references/guide.md).",
			].join("\n")
		);

		expect(skill.frontmatterErrors).toEqual([]);
		expect(skill.frontmatter?.name).toBe("sample-skill");
		expect(skill.frontmatter?.["disable-model-invocation"]).toBe(true);
		expect(skill.frontmatter?.["argument-hint"]).toBe("[mode=fast]");
		expect(skill.firstH1).toBe("Sample Skill");
		expect(skill.relativeLinks).toHaveLength(1);

		const openAi = parseOpenAiYaml(
			[
				"interface:",
				'  display_name: "Sample"',
				'  brand_color: "#F03C2E"',
				"policy:",
				"  allow_implicit_invocation: false",
			].join("\n")
		);
		expect(openAi.errors).toEqual([]);
		expect(openAi.data?.interface?.brand_color).toBe("#F03C2E");
		expect(openAi.data?.policy?.allow_implicit_invocation).toBe(false);
	});
});
