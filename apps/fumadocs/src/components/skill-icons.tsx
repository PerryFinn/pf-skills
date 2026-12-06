import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const BASE_PROPS: IconProps = {
	fill: "none",
	height: 16,
	stroke: "currentColor",
	strokeLinecap: "round",
	strokeLinejoin: "round",
	strokeWidth: 1.75,
	viewBox: "0 0 24 24",
	width: 16,
};

export function TerminalIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<polyline points="4 17 10 11 4 5" />
			<line x1="12" x2="20" y1="19" y2="19" />
		</svg>
	);
}

export function SparklesIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
			<path d="M20 3v4" />
			<path d="M22 5h-4" />
		</svg>
	);
}

export function LayersIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
			<path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
			<path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
		</svg>
	);
}

export function CopyIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<rect height="14" rx="2" ry="2" width="14" x="8" y="8" />
			<path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
		</svg>
	);
}

export function CheckIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="M20 6 9 17l-5-5" />
		</svg>
	);
}

export function AlertCircleIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<circle cx="12" cy="12" r="10" />
			<line x1="12" x2="12" y1="8" y2="12" />
			<line x1="12" x2="12.01" y1="16" y2="16" />
		</svg>
	);
}

export function FileTextIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
			<path d="M14 2v4a2 2 0 0 0 2 2h4" />
			<path d="M10 9H8" />
			<path d="M16 13H8" />
			<path d="M16 17H8" />
		</svg>
	);
}

export function FileCodeIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="M10 12.5 8 15l2 2.5" />
			<path d="m14 12.5 2 2.5-2 2.5" />
			<path d="M14 2v4a2 2 0 0 0 2 2h4" />
			<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z" />
		</svg>
	);
}

export function BookOpenIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="M12 7v14" />
			<path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
		</svg>
	);
}

export function ExternalLinkIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="M15 3h6v6" />
			<path d="M10 14 21 3" />
			<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
		</svg>
	);
}

export function ChevronDownIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="m6 9 6 6 6-6" />
		</svg>
	);
}

export function PackageIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />
			<path d="M12 22V12" />
			<polyline points="3.29 7 12 12 20.71 7" />
			<path d="m7.5 4.27 9 5.15" />
		</svg>
	);
}

export function FileImageIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
			<path d="M14 2v4a2 2 0 0 0 2 2h4" />
			<circle cx="10" cy="12" r="2" />
			<path d="m20 17-1.296-1.296a2.41 2.41 0 0 0-3.408 0L9 22" />
		</svg>
	);
}

export function SettingsIcon(props: IconProps) {
	return (
		<svg aria-hidden="true" {...BASE_PROPS} {...props}>
			<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
			<circle cx="12" cy="12" r="3" />
		</svg>
	);
}
