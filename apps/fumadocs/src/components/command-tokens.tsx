export function CommandTokens({ command }: { command: string }) {
	const parts = command.split(" ");
	if (parts.length < 4) {
		return <>{command}</>;
	}
	const [runner, ...rest] = parts;
	return (
		<>
			<span className="text-fd-muted-foreground">{runner}</span>{" "}
			<span>{rest.join(" ")}</span>
		</>
	);
}
