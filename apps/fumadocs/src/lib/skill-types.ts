export type SkillFileKind =
	| "asset"
	| "extra"
	| "openai-config"
	| "reference"
	| "skill";

export interface SkillFileMeta {
	kind: SkillFileKind;
	path: string;
	size: number;
}

export interface SkillReferenceMeta {
	path: string;
	slug: string;
	title: string;
}

export interface SkillDirectoryItem {
	argumentHint?: string;
	brandColor?: string;
	displayName: string;
	fileCount: number;
	hasReferences: boolean;
	installCommand: string;
	invocationMode: "explicit-only" | "model-or-explicit";
	referenceCount: number;
	shortDescription: string;
	slug: string;
	url: string;
}

export interface SkillPageMeta {
	argumentHint?: string;
	bodyChars: number;
	bodyLines: number;
	brandColor?: string;
	defaultPrompt?: string;
	disableModelInvocation: boolean;
	displayName: string;
	fileCount: number;
	files: SkillFileMeta[];
	hasAssets: boolean;
	hasReferences: boolean;
	headingsCount: number;
	iconDataUri?: string;
	installCommand: string;
	invocationMode: "explicit-only" | "model-or-explicit";
	references: SkillReferenceMeta[];
	slug: string;
}

export interface SkillCopyStrings {
	bundleLabel: string;
	collapseRef: string;
	copied: string;
	copyCommand: string;
	copyFailed: string;
	copyPrompt: string;
	copyTrigger: string;
	expandRef: string;
	explicitBadge: string;
	explicitPolicyHint: string;
	fileKindLabels: Record<SkillFileKind, string>;
	filesSummary: (count: number) => string;
	installLabel: string;
	instructionsLabel: string;
	invocationLabel: string;
	linesCount: (count: number) => string;
	modelOrExplicitBadge: string;
	modelOrExplicitPolicyHint: string;
	packageFilesTitle: (count: number) => string;
	referencesBadge: (count: number) => string;
	referencesQuickJump: string;
	sourceLabel: string;
	starterPromptLabel: string;
	triggerLabel: string;
	viewOnGitHub: string;
	viewSourceFile: string;
}

const ZH_STRINGS: SkillCopyStrings = {
	bundleLabel: "技能包构成",
	collapseRef: "收起正文",
	copied: "已复制",
	copyCommand: "复制安装命令",
	copyFailed: "复制失败",
	copyPrompt: "复制推荐提示词",
	copyTrigger: "复制调用命令",
	expandRef: "展开正文",
	explicitBadge: "仅显式调用",
	explicitPolicyHint: "disable-model-invocation: true",
	fileKindLabels: {
		skill: "主指令",
		"openai-config": "配置",
		reference: "参考文档",
		asset: "资源",
		extra: "附加文档",
	},
	filesSummary: (count) => `${count} 个文件`,
	installLabel: "快速安装",
	instructionsLabel: "技能指令",
	invocationLabel: "触发策略",
	linesCount: (count) => `${count} 行`,
	modelOrExplicitBadge: "自动 / 显式调用",
	modelOrExplicitPolicyHint: "支持模型按场景自动选用",
	packageFilesTitle: (count) => `技能包文件清单（${count}）`,
	referencesBadge: (count) => `${count} 篇参考文档`,
	referencesQuickJump: "附带参考文档",
	sourceLabel: "源文件",
	starterPromptLabel: "推荐提示词",
	triggerLabel: "调用入口",
	viewOnGitHub: "在 GitHub 查看",
	viewSourceFile: "源文件",
};

const EN_STRINGS: SkillCopyStrings = {
	bundleLabel: "Bundle",
	collapseRef: "Collapse",
	copied: "Copied",
	copyCommand: "Copy install command",
	copyFailed: "Copy failed",
	copyPrompt: "Copy starter prompt",
	copyTrigger: "Copy slash command",
	expandRef: "Expand",
	explicitBadge: "Explicit only",
	explicitPolicyHint: "disable-model-invocation: true",
	fileKindLabels: {
		skill: "Primary",
		"openai-config": "Config",
		reference: "Reference",
		asset: "Asset",
		extra: "Extra",
	},
	filesSummary: (count) => `${count} ${count === 1 ? "file" : "files"}`,
	installLabel: "Quick install",
	instructionsLabel: "Skill Instructions",
	invocationLabel: "Invocation",
	linesCount: (count) => `${count} ${count === 1 ? "line" : "lines"}`,
	modelOrExplicitBadge: "Auto & Explicit",
	modelOrExplicitPolicyHint: "Model may invoke automatically",
	packageFilesTitle: (count) => `Package files (${count})`,
	referencesBadge: (count) =>
		`${count} ${count === 1 ? "reference" : "references"}`,
	referencesQuickJump: "Bundled references",
	sourceLabel: "Source",
	starterPromptLabel: "Starter prompt",
	triggerLabel: "Trigger",
	viewOnGitHub: "View on GitHub",
	viewSourceFile: "Source",
};

export function getSkillCopyStrings(lang?: string): SkillCopyStrings {
	return lang === "zh-CN" ? ZH_STRINGS : EN_STRINGS;
}

export function formatByteSize(bytes: number): string {
	if (bytes < 1024) {
		return `${bytes} B`;
	}
	const kb = bytes / 1024;
	return kb >= 10 ? `${Math.round(kb)} KB` : `${kb.toFixed(1)} KB`;
}
