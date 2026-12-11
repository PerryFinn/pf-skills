import { useStaticSearch } from "fumadocs-core/search/client";
import {
	SearchDialog,
	SearchDialogClose,
	SearchDialogContent,
	SearchDialogHeader,
	SearchDialogIcon,
	SearchDialogInput,
	SearchDialogList,
	SearchDialogOverlay,
	type SharedProps,
} from "fumadocs-ui/components/dialog/search";
import { useI18n } from "fumadocs-ui/contexts/i18n";

export default function DefaultSearchDialog(props: SharedProps) {
	const { locale } = useI18n(); // (optional) for i18n
	const search = useStaticSearch({
		delayMs: 50,
		locale,
	});

	return (
		<SearchDialog {...search} {...props}>
			<SearchDialogOverlay className="motion-reduce:animate-none" />
			<SearchDialogContent className="motion-reduce:animate-none">
				<SearchDialogHeader>
					<SearchDialogIcon />
					<SearchDialogInput />
					<SearchDialogClose />
				</SearchDialogHeader>
				<SearchDialogList className="motion-reduce:transition-none" />
			</SearchDialogContent>
		</SearchDialog>
	);
}
