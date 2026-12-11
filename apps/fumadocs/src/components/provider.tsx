import { navigate } from "astro:transitions/client";
import { RootProvider } from "fumadocs-ui/provider/astro";
import type { ReactNode } from "react";

import SearchDialog from "@/components/search";

const ZH_CN_TRANSLATIONS: Record<string, string> = {
	"Back to Home(404 not found page)": "返回首页",
	"Choose a language(language switcher)": "选择语言",
	"Close Banner(banner)(aria-label)": "关闭横幅",
	"Close Search(search dialog)(aria-label)": "关闭搜索",
	"Close Sidebar(aria-label)": "关闭侧边栏",
	"Close Sidebar(sidebar)(aria-label)": "关闭侧边栏",
	"Collapse Sidebar(sidebar)(aria-label)": "折叠侧边栏",
	"Copied Anchor Link(heading anchor)(aria-label)": "已复制标题链接",
	"Copied Link(accordion)(aria-label)": "已复制链接",
	"Copied Markdown(page actions)": "已复制 Markdown",
	"Copied Text(code block)(aria-label)": "已复制代码",
	"Copy Anchor Link(heading anchor)(aria-label)": "复制标题链接",
	"Copy Link(accordion)(aria-label)": "复制链接",
	"Copy Markdown(page actions)": "复制 Markdown",
	"Copy Text(code block)(aria-label)": "复制代码",
	"Dark(theme switcher)(aria-label)": "深色",
	displayName: "简体中文",
	"Edit on GitHub(edit page)": "在 GitHub 编辑",
	"Hide Sidebar(sidebar)": "收起侧边栏",
	"Language(language switcher)": "语言",
	"Last updated on(page footer)": "最后更新于",
	"Light(theme switcher)(aria-label)": "浅色",
	"Next Page(pagination)": "下一页",
	"No Headings(table of contents)": "暂无目录",
	"No results found(search dialog)": "未找到相关结果",
	"On this page(table of contents)": "本页目录",
	"Open Search(search trigger)(aria-label)": "打开搜索",
	"Open Sidebar(aria-label)": "打开侧边栏",
	"Open Sidebar(sidebar)(aria-label)": "打开侧边栏",
	"Open in ChatGPT(page actions)": "在 ChatGPT 打开",
	"Open in Claude(page actions)": "在 Claude 打开",
	"Open in Cursor(page actions)": "在 Cursor 打开",
	"Open in GitHub(page actions)": "在 GitHub 打开",
	"Open in Scira AI(page actions)": "在 Scira AI 打开",
	"Open(page actions)": "打开",
	"Options(aria-label)": "更多选项",
	"Page Not Found(404 not found page)": "页面未找到",
	"Previous Page(pagination)": "上一页",
	"Search failed(search dialog)": "搜索失败",
	"Search failed, showing results for {query}(search dialog)":
		"搜索失败，当前显示 {query} 的结果",
	"Search(search dialog)": "搜索技能与文档…",
	"Search(search trigger)": "搜索文档",
	"Show Sidebar(sidebar)": "展开侧边栏",
	"Skip to Content(skip link)": "跳至正文",
	"System(theme switcher)(aria-label)": "跟随系统",
	"Table of Contents(inline table of contents)": "本页目录",
	"The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.(404 not found page)":
		"你访问的页面可能已被移除、重命名或暂时不可用。",
	"Theme(site menu)": "主题",
	"Toggle Menu(home layout header)(aria-label)": "切换菜单",
	"Toggle Theme(theme switcher)(aria-label)": "切换主题",
	"View as Markdown(page actions)": "查看 Markdown",
};

// Keep locale/locales unset: passing locale enables locale-scoped static search
// lookups, and passing locales enables URL locale prefixes.
const I18N_CONFIG = {
	translations: ZH_CN_TRANSLATIONS,
};

export interface ProviderProps {
	children?: ReactNode;
	/** `Astro.params` */
	params: Record<string, string | undefined>;
	/** `Astro.url.pathname` */
	pathname: string;
}

export function Provider({ pathname, params, children }: ProviderProps) {
	return (
		<RootProvider
			i18n={I18N_CONFIG}
			navigate={navigate}
			params={params}
			pathname={pathname}
			search={{ SearchDialog }}
		>
			{children}
		</RootProvider>
	);
}
