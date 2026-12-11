import type { ReactElement, ReactNode } from "react";

import { appName, gitConfig, installCommand } from "@/lib/shared";
import type { SkillPageMeta } from "@/lib/skill-types";

export interface OgCardProps {
	description?: string;
	site?: string;
	skill?: SkillPageMeta;
	title: string;
}

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;
const SANS_FONT = '"Noto Sans SC", sans-serif';
const MONO_FONT = "ui-monospace, monospace";

const COLORS = {
	canvasBg: "#0b0d11",
	cardBg: "#131720",
	cardBorder: "#242a36",
	terminalBg: "#0e1118",
	terminalBorder: "#222836",
	pillBg: "#0c1017",
	pillBorder: "#262e3e",
	neutralBadgeBg: "rgba(148, 163, 184, 0.09)",
	neutralBadgeBorder: "#2b3344",
	textPrimary: "#f8fafc",
	textSecondary: "#cbd5e1",
	textMuted: "#94a3b8",
	textSubtle: "#64748b",
	brandBadgeBg: "#f8fafc",
	brandBadgeFg: "#0b0d11",
	autoAccent: "#10b981",
	autoText: "#34d399",
	explicitAccent: "#f59e0b",
	explicitText: "#fbbf24",
	docAccent: "#3b82f6",
	docText: "#93c5fd",
	docIcon: "#60a5fa",
} as const;

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const FULLWIDTH_CHAR_RE = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/;
const WHITESPACE_RUN_RE = /\s+/g;

function normalizeHexColor(
	value: string | undefined,
	fallback: string
): string {
	if (!value) {
		return fallback;
	}
	const trimmed = value.trim();
	if (!HEX_COLOR_RE.test(trimmed)) {
		return fallback;
	}
	if (trimmed.length === 4) {
		const [, r, g, b] = trimmed;
		return `#${r}${r}${g}${g}${b}${b}`;
	}
	return trimmed;
}

function hexToRgba(hex: string, alpha: number): string {
	const normalized = normalizeHexColor(hex, COLORS.docAccent);
	const r = Number.parseInt(normalized.slice(1, 3), 16);
	const g = Number.parseInt(normalized.slice(3, 5), 16);
	const b = Number.parseInt(normalized.slice(5, 7), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function truncateDisplayText(text: string, maxUnits: number): string {
	const cleaned = text.trim().replace(WHITESPACE_RUN_RE, " ");
	if (!cleaned) {
		return "";
	}
	let units = 0;
	let cutIndex = 0;
	for (const char of cleaned) {
		const charUnits = FULLWIDTH_CHAR_RE.test(char) ? 1 : 0.56;
		if (units + charUnits > maxUnits) {
			return `${cleaned.slice(0, Math.max(0, cutIndex)).trimEnd()}…`;
		}
		units += charUnits;
		cutIndex += char.length;
	}
	return cleaned;
}

function getTitleFontSize(text: string): number {
	const { length } = [...text];
	if (length > 24) {
		return 44;
	}
	if (length > 18) {
		return 50;
	}
	return 58;
}

function SparklesSvg({ color, size }: { color: string; size: number }) {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height={size}
			stroke={color}
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="1.9"
			viewBox="0 0 24 24"
			width={size}
			xmlns="http://www.w3.org/2000/svg"
		>
			<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
			<path d="M20 3v4" />
			<path d="M22 5h-4" />
		</svg>
	);
}

function TerminalSvg({ color, size }: { color: string; size: number }) {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height={size}
			stroke={color}
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="2"
			viewBox="0 0 24 24"
			width={size}
			xmlns="http://www.w3.org/2000/svg"
		>
			<polyline points="4 17 10 11 4 5" />
			<line x1="12" x2="20" y1="19" y2="19" />
		</svg>
	);
}

function BookOpenSvg({ color, size }: { color: string; size: number }) {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height={size}
			stroke={color}
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="1.9"
			viewBox="0 0 24 24"
			width={size}
			xmlns="http://www.w3.org/2000/svg"
		>
			<path d="M12 7v14" />
			<path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
		</svg>
	);
}

function FilesSvg({ color, size }: { color: string; size: number }) {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height={size}
			stroke={color}
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="1.9"
			viewBox="0 0 24 24"
			width={size}
			xmlns="http://www.w3.org/2000/svg"
		>
			<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
			<path d="M14 2v4a2 2 0 0 0 2 2h4" />
			<path d="M10 9H8" />
			<path d="M16 13H8" />
			<path d="M16 17H8" />
		</svg>
	);
}

function HeaderPill({
	backgroundColor,
	borderColor,
	children,
	color,
	fontWeight = 600,
}: {
	backgroundColor: string;
	borderColor: string;
	children: ReactNode;
	color: string;
	fontWeight?: number;
}) {
	return (
		<div
			style={{
				display: "flex",
				flexDirection: "row",
				alignItems: "center",
				gap: "8px",
				height: "40px",
				padding: "0 16px",
				borderRadius: "9999px",
				backgroundColor,
				border: `1px solid ${borderColor}`,
				color,
				fontSize: "17px",
				fontWeight,
			}}
		>
			{children}
		</div>
	);
}

function BrandBadge({ siteName }: { siteName: string }) {
	return (
		<div
			style={{
				display: "flex",
				flexDirection: "row",
				alignItems: "center",
				gap: "12px",
			}}
		>
			<div
				style={{
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					width: "34px",
					height: "34px",
					borderRadius: "9px",
					backgroundColor: COLORS.brandBadgeBg,
					color: COLORS.brandBadgeFg,
					fontFamily: MONO_FONT,
					fontWeight: 700,
					fontSize: "16px",
					letterSpacing: "-0.03em",
				}}
			>
				pf
			</div>
			<span
				style={{
					fontFamily: MONO_FONT,
					fontWeight: 600,
					fontSize: "22px",
					color: COLORS.textPrimary,
					letterSpacing: "-0.02em",
				}}
			>
				{siteName}
			</span>
		</div>
	);
}

function TerminalCommand({
	accentColor,
	command,
}: {
	accentColor: string;
	command: string;
}) {
	const parts = command.split(" ");
	const hasRunnerPrefix = parts.length >= 2 && parts[0] === "npx";
	const restCommand = hasRunnerPrefix ? parts.slice(1).join(" ") : command;
	const fontSize = command.length > 62 ? 17 : 19;

	return (
		<div
			style={{
				display: "flex",
				flexDirection: "row",
				alignItems: "center",
				gap: "11px",
				minWidth: 0,
				flex: 1,
				overflow: "hidden",
			}}
		>
			<span
				style={{
					fontFamily: MONO_FONT,
					fontWeight: 700,
					fontSize: `${fontSize + 1}px`,
					color: accentColor,
					flexShrink: 0,
				}}
			>
				$
			</span>
			<div
				style={{
					display: "flex",
					flexDirection: "row",
					alignItems: "center",
					gap: "8px",
					minWidth: 0,
					overflow: "hidden",
					whiteSpace: "nowrap",
					fontFamily: MONO_FONT,
					fontSize: `${fontSize}px`,
					fontWeight: 500,
				}}
			>
				{hasRunnerPrefix ? (
					<span style={{ color: COLORS.textMuted, flexShrink: 0 }}>npx</span>
				) : null}
				<span style={{ color: "#e2e8f0" }}>{restCommand}</span>
			</div>
		</div>
	);
}

function SkillHeroGraphic({
	accentColor,
	iconDataUri,
	isAutoCapable,
}: {
	accentColor: string;
	iconDataUri?: string;
	isAutoCapable: boolean;
}) {
	if (iconDataUri) {
		return (
			<img
				alt=""
				height={48}
				src={iconDataUri}
				style={{ width: "48px", height: "48px", objectFit: "contain" }}
				width={48}
			/>
		);
	}
	if (isAutoCapable) {
		return <SparklesSvg color={accentColor} size={38} />;
	}
	return <TerminalSvg color={accentColor} size={38} />;
}

interface OgCardFrameProps {
	accentColor: string;
	command: string;
	commandAccentColor?: string;
	description?: string;
	footerMeta: ReactNode;
	headerBadges: ReactNode;
	hero: ReactNode;
	siteName: string;
}

function OgCardFrame({
	accentColor,
	command,
	commandAccentColor = accentColor,
	description,
	footerMeta,
	headerBadges,
	hero,
	siteName,
}: OgCardFrameProps): ReactElement {
	return (
		<div
			style={{
				display: "flex",
				flexDirection: "column",
				width: `${CARD_WIDTH}px`,
				height: `${CARD_HEIGHT}px`,
				backgroundColor: COLORS.canvasBg,
				padding: "32px",
				fontFamily: SANS_FONT,
			}}
		>
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					justifyContent: "space-between",
					width: "100%",
					height: "100%",
					backgroundColor: COLORS.cardBg,
					backgroundImage: `linear-gradient(180deg, ${hexToRgba(accentColor, 0.09)} 0%, rgba(19, 23, 32, 0) 38%)`,
					border: `1px solid ${COLORS.cardBorder}`,
					borderRadius: "24px",
					overflow: "hidden",
				}}
			>
				<div
					style={{
						display: "flex",
						width: "100%",
						height: "6px",
						backgroundColor: accentColor,
						flexShrink: 0,
					}}
				/>

				<div
					style={{
						display: "flex",
						flexDirection: "row",
						alignItems: "center",
						justifyContent: "space-between",
						gap: "16px",
						padding: "30px 44px 0 44px",
						flexShrink: 0,
					}}
				>
					<BrandBadge siteName={siteName} />
					<div
						style={{
							display: "flex",
							flexDirection: "row",
							alignItems: "center",
							gap: "12px",
						}}
					>
						{headerBadges}
					</div>
				</div>

				<div
					style={{
						display: "flex",
						flexDirection: "column",
						justifyContent: "center",
						flex: 1,
						gap: "24px",
						padding: "20px 44px 26px 44px",
						overflow: "hidden",
					}}
				>
					{hero}
					{description ? (
						<div
							style={{
								display: "flex",
								maxWidth: "960px",
								fontSize: "29px",
								fontWeight: 400,
								color: COLORS.textSecondary,
								lineHeight: 1.56,
								overflow: "hidden",
							}}
						>
							{description}
						</div>
					) : null}
				</div>

				<div
					style={{
						display: "flex",
						flexDirection: "row",
						alignItems: "center",
						justifyContent: "space-between",
						gap: "24px",
						height: "74px",
						padding: "0 44px",
						backgroundColor: COLORS.terminalBg,
						borderTop: `1px solid ${COLORS.terminalBorder}`,
						flexShrink: 0,
					}}
				>
					<TerminalCommand accentColor={commandAccentColor} command={command} />
					{footerMeta}
				</div>
			</div>
		</div>
	);
}

function renderSkillOgCard({
	description,
	siteName,
	skill,
}: {
	description?: string;
	siteName: string;
	skill: SkillPageMeta;
}): ReactElement {
	const isAutoCapable = skill.invocationMode === "model-or-explicit";
	const defaultAccent = isAutoCapable
		? COLORS.autoAccent
		: COLORS.explicitAccent;
	const accentColor = normalizeHexColor(skill.brandColor, defaultAccent);

	const policyText = isAutoCapable ? "自动 / 显式调用" : "仅显式调用";
	const policyColor = isAutoCapable ? COLORS.autoText : COLORS.explicitText;
	const policyBg = isAutoCapable
		? "rgba(16, 185, 129, 0.13)"
		: "rgba(245, 158, 11, 0.13)";
	const policyBorder = isAutoCapable
		? "rgba(52, 211, 153, 0.32)"
		: "rgba(251, 191, 36, 0.32)";

	const displayTitle = truncateDisplayText(skill.displayName, 34);
	const displayDescription = description
		? truncateDisplayText(description, 88)
		: "";
	const skillInstallCommand =
		skill.installCommand || `${installCommand} --skill ${skill.slug}`;
	const titleFontSize = getTitleFontSize(displayTitle);

	return (
		<OgCardFrame
			accentColor={accentColor}
			command={skillInstallCommand}
			description={displayDescription}
			footerMeta={
				<div
					style={{
						display: "flex",
						flexDirection: "row",
						alignItems: "center",
						gap: "8px",
						flexShrink: 0,
						color: COLORS.textMuted,
						fontSize: "18px",
						fontWeight: 500,
					}}
				>
					<FilesSvg color={COLORS.textSubtle} size={18} />
					<span>{skill.fileCount} 个文件</span>
				</div>
			}
			headerBadges={
				<>
					<HeaderPill
						backgroundColor={policyBg}
						borderColor={policyBorder}
						color={policyColor}
					>
						{isAutoCapable ? (
							<SparklesSvg color={policyColor} size={17} />
						) : (
							<TerminalSvg color={policyColor} size={17} />
						)}
						<span>{policyText}</span>
					</HeaderPill>
					{skill.references.length > 0 ? (
						<HeaderPill
							backgroundColor={COLORS.neutralBadgeBg}
							borderColor={COLORS.neutralBadgeBorder}
							color={COLORS.textSecondary}
							fontWeight={500}
						>
							<BookOpenSvg color={COLORS.textMuted} size={16} />
							<span>{skill.references.length} 篇参考文档</span>
						</HeaderPill>
					) : null}
				</>
			}
			hero={
				<div
					style={{
						display: "flex",
						flexDirection: "row",
						alignItems: "center",
						gap: "24px",
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							width: "90px",
							height: "90px",
							borderRadius: "22px",
							backgroundColor: hexToRgba(accentColor, 0.14),
							border: `1.5px solid ${hexToRgba(accentColor, 0.4)}`,
							flexShrink: 0,
						}}
					>
						<SkillHeroGraphic
							accentColor={accentColor}
							iconDataUri={skill.iconDataUri}
							isAutoCapable={isAutoCapable}
						/>
					</div>

					<div
						style={{
							display: "flex",
							flexDirection: "column",
							alignItems: "flex-start",
							gap: "10px",
							minWidth: 0,
							flex: 1,
						}}
					>
						<div
							style={{
								display: "flex",
								fontSize: `${titleFontSize}px`,
								fontWeight: 700,
								color: COLORS.textPrimary,
								lineHeight: 1.08,
								letterSpacing: "-0.025em",
							}}
						>
							{displayTitle}
						</div>

						<div
							style={{
								display: "flex",
								flexDirection: "row",
								alignItems: "center",
								gap: "10px",
								padding: "6px 14px",
								borderRadius: "10px",
								backgroundColor: COLORS.pillBg,
								border: `1px solid ${COLORS.pillBorder}`,
							}}
						>
							<span
								style={{
									fontFamily: MONO_FONT,
									fontSize: "21px",
									fontWeight: 600,
									color: "#e2e8f0",
								}}
							>
								/{skill.slug}
							</span>
							{skill.argumentHint ? (
								<span
									style={{
										fontFamily: MONO_FONT,
										fontSize: "20px",
										fontWeight: 500,
										color: COLORS.textMuted,
									}}
								>
									{skill.argumentHint}
								</span>
							) : null}
						</div>
					</div>
				</div>
			}
			siteName={siteName}
		/>
	);
}

function renderDocOgCard({
	description,
	siteName,
	title,
}: {
	description?: string;
	siteName: string;
	title: string;
}): ReactElement {
	const accentColor = COLORS.docAccent;
	const displayTitle = truncateDisplayText(title, 34);
	const displayDescription = description
		? truncateDisplayText(description, 96)
		: "";
	const titleFontSize = getTitleFontSize(displayTitle);

	return (
		<OgCardFrame
			accentColor={accentColor}
			command={installCommand}
			commandAccentColor={COLORS.docIcon}
			description={displayDescription}
			footerMeta={
				<div
					style={{
						display: "flex",
						flexDirection: "row",
						alignItems: "center",
						flexShrink: 0,
						fontFamily: MONO_FONT,
						fontSize: "18px",
						fontWeight: 500,
						color: COLORS.textMuted,
					}}
				>
					{`${gitConfig.user}/${gitConfig.repo}`}
				</div>
			}
			headerBadges={
				<HeaderPill
					backgroundColor="rgba(59, 130, 246, 0.13)"
					borderColor="rgba(96, 165, 250, 0.32)"
					color={COLORS.docText}
				>
					<BookOpenSvg color={COLORS.docIcon} size={17} />
					<span>{siteName} 文档</span>
				</HeaderPill>
			}
			hero={
				<div
					style={{
						display: "flex",
						flexDirection: "row",
						alignItems: "center",
						gap: "24px",
					}}
				>
					<div
						style={{
							display: "flex",
							alignItems: "center",
							justifyContent: "center",
							width: "80px",
							height: "80px",
							borderRadius: "20px",
							backgroundColor: hexToRgba(accentColor, 0.13),
							border: `1.5px solid ${hexToRgba(accentColor, 0.36)}`,
							flexShrink: 0,
						}}
					>
						<BookOpenSvg color={COLORS.docIcon} size={36} />
					</div>

					<div
						style={{
							display: "flex",
							fontSize: `${titleFontSize}px`,
							fontWeight: 700,
							color: COLORS.textPrimary,
							lineHeight: 1.15,
							letterSpacing: "-0.025em",
						}}
					>
						{displayTitle}
					</div>
				</div>
			}
			siteName={siteName}
		/>
	);
}

export function renderOgCard({
	description,
	site,
	skill,
	title,
}: OgCardProps): ReactElement {
	const siteName = site || appName;
	if (skill) {
		return renderSkillOgCard({ description, siteName, skill });
	}
	return renderDocOgCard({ description, siteName, title });
}
