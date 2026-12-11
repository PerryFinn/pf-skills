import { Loader2 } from "lucide-react";

export default function Loader() {
	return (
		<div
			aria-busy="true"
			className="flex flex-1 items-center justify-center gap-2 px-4 py-16 text-muted-foreground text-sm"
		>
			<Loader2 aria-hidden="true" className="size-4 motion-safe:animate-spin" />
			<span>正在加载...</span>
		</div>
	);
}
