function legacyCopyText(text: string): boolean {
	if (typeof document === "undefined") {
		return false;
	}
	const previousFocus =
		document.activeElement instanceof HTMLElement
			? document.activeElement
			: null;
	const field = document.createElement("textarea");
	field.value = text;
	field.setAttribute("readonly", "");
	field.style.cssText =
		"position:fixed;inset-block-start:0;inset-inline-start:-9999px;opacity:0;pointer-events:none";
	document.body.append(field);
	field.select();
	field.setSelectionRange(0, text.length);
	try {
		return document.execCommand("copy");
	} catch {
		return false;
	} finally {
		field.remove();
		previousFocus?.focus({ preventScroll: true });
	}
}

export async function writeClipboardText(text: string): Promise<boolean> {
	if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
		try {
			await navigator.clipboard.writeText(text);
			return true;
		} catch {
			return legacyCopyText(text);
		}
	}
	return legacyCopyText(text);
}
