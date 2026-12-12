import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { discoverSkillDirs, resolveRepoRoot } from "@pf-skills/skills/loader";
import { loader } from "fumadocs-core/source";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SkillBody } from "../src/components/skill-body";
import { compileSkillPage } from "../src/lib/skills/compile";
import { readSkill } from "../src/lib/skills/loader";
import { createSkillSource } from "../src/lib/skills/source";

function loadPages(root: string) {
	const records = discoverSkillDirs(root).map((slug) =>
		readSkill(join(root, slug))
	);
	return loader({ source: createSkillSource(records), baseUrl: "/docs" });
}

test("builds the directory, page metadata and search records from the same skills", async () => {
	const source = loadPages(join(resolveRepoRoot(), "skills"));
	const index = source.getPage(["skills"]);
	const page = source.getPage(["skills", "pf-cap"]);
	assert.ok(index && page);
	assert.equal(page.url, "/docs/skills/pf-cap");
	assert.equal(page.data.sourceFile, "skills/pf-cap/SKILL.md");
	assert.equal(page.data.skill?.brandColor, "#F03C2E");
	assert.ok(
		page.data.skill?.iconDataUri?.startsWith("data:image/svg+xml;base64,")
	);
	assert.equal(
		page.data.skill?.installCommand,
		"npx skills add PerryFinn/pf-skills --skill pf-cap"
	);
	assert.ok(
		(await index.data.getText("processed")).includes(
			"[`pf-cap`](/docs/skills/pf-cap)"
		)
	);
	const content = await page.data.load();
	assert.ok(
		content.toc.some((item) => item.title === "提交规范" && item.depth === 3)
	);
	assert.ok(
		content.structuredData.headings.some((item) => item.content === "提交规范")
	);
	assert.ok(content.markdown.includes("[提交规范](#ref-commit-conventions)"));
});

test("renders package manager and named code tabs in the skill body", async () => {
	const { tree } = await compileSkillPage(
		[
			"```npm",
			"npm install sample",
			"```",
			"",
			"```package-install",
			"widget",
			"```",
			"",
			'```bash tab="First"',
			"echo first",
			"```",
			"",
			'```bash tab="Second"',
			"echo second",
			"```",
		].join("\n")
	);
	const html = renderToStaticMarkup(createElement(SkillBody, { tree }));
	assert.equal(html.match(/role="tablist"/g)?.length, 3);
	assert.ok(html.includes("sample"));
	assert.ok(html.includes("widget"));
	assert.ok(html.includes("First"));
	assert.ok(html.includes("Second"));
});

test("shares repeated tags without merging different link destinations", async () => {
	const { tree } = await compileSkillPage(
		"[First](#one) [Second](#two) [Third](#one)"
	);
	assert.equal(tree.tags.filter((tag) => tag.tagName === "a").length, 2);
	const html = renderToStaticMarkup(createElement(SkillBody, { tree }));
	assert.deepEqual(
		Array.from(html.matchAll(/href="([^"]+)"/g), (match) => match[1]),
		["#one", "#two", "#one"]
	);
});

test("rejects unknown components and dynamic JSX attributes", async () => {
	await assert.rejects(compileSkillPage("<Widget />"), {
		message: "Unexpected component Widget in skill Markdown",
	});
	await assert.rejects(compileSkillPage("<SkillReference id={1} />"), {
		message: "Unexpected expression in skill Markdown",
	});
});

test("adds, updates and removes skill pages without page files", async () => {
	const root = mkdtempSync(join(tmpdir(), "pf-docs-test-"));
	try {
		const dir = join(root, "pf-demo");
		mkdirSync(dir);
		const path = join(dir, "SKILL.md");
		const metadata = "---\nname: pf-demo\ndescription: Demo skill\n---\n";
		writeFileSync(path, `${metadata}# Demo\n\nFirst version.`);
		const page = loadPages(root).getPage(["skills", "pf-demo"]);
		assert.ok(page);
		assert.equal(await page.data.getText("processed"), "First version.\n");
		writeFileSync(path, `${metadata}# Demo\n\nUpdated text.`);
		const updated = loadPages(root).getPage(["skills", "pf-demo"]);
		assert.ok(updated);
		assert.ok(
			(await updated.data.structuredData()).contents.some(
				(item) => item.content === "Updated text."
			)
		);
		rmSync(dir, { recursive: true });
		const removed = loadPages(root);
		assert.equal(removed.getPage(["skills", "pf-demo"]), undefined);
		assert.equal(removed.getPages().length, 1);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("preserves autolinks, nested reference targets and code samples", async () => {
	const root = mkdtempSync(join(tmpdir(), "pf-docs-links-"));
	try {
		const directory = join(root, "pf-demo");
		const reference = join(directory, "references/nested");
		mkdirSync(reference, { recursive: true });
		writeFileSync(
			join(directory, "SKILL.md"),
			'---\nname: pf-demo\ndescription: "Demo <topic> with {var} | pipe"\n---\n# Demo\n\n## Usage\n\n<https://example.com/a_(b)>\n\n`<https://example.com>`\n\n`[Example](references/nested/guide.md)`\n\n[Guide](references/nested/guide.md)\n\n[Details](references/nested/guide.md#details)\n'
		);
		writeFileSync(
			join(reference, "guide.md"),
			"# Guide\n\n## Details\n\n[Back to usage](../../SKILL.md#usage)\n\n[This section](#details)\n"
		);
		const source = loadPages(root);
		const page = source.getPage(["skills", "pf-demo"]);
		const index = source.getPage(["skills"]);
		assert.ok(page && index);
		const { markdown, tree, toc } = await page.data.load();
		const github =
			"https://github.com/PerryFinn/pf-skills/blob/main/skills/pf-demo";
		assert.ok(
			(await index.data.getText("processed")).includes(
				"Demo \\<topic\\> with \\{var\\} \\| pipe"
			)
		);
		assert.ok(
			markdown.includes(
				"[https://example.com/a_(b)](<https://example.com/a_(b)>)"
			)
		);
		assert.ok(markdown.includes("`<https://example.com>`"));
		assert.ok(markdown.includes("`[Example](references/nested/guide.md)`"));
		assert.ok(markdown.includes("[Guide](#ref-nested-guide)"));
		assert.ok(
			markdown.includes(
				`[Details](${github}/references/nested/guide.md#details)`
			)
		);
		assert.ok(markdown.includes(`[Back to usage](${github}/SKILL.md#usage)`));
		assert.ok(
			markdown.includes(
				`[This section](${github}/references/nested/guide.md#details)`
			)
		);
		assert.ok(toc.some((item) => item.title === "Details" && item.depth === 4));
		const html = renderToStaticMarkup(createElement(SkillBody, { tree }));
		assert.ok(html.includes('href="#ref-nested-guide"'));
		assert.ok(html.includes('id="ref-nested-guide"'));
		assert.ok(html.includes('aria-controls="ref-nested-guide-body"'));
		assert.ok(html.includes('id="ref-nested-guide-body"'));
		assert.ok(html.includes(`href="${github}/references/nested/guide.md"`));
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
