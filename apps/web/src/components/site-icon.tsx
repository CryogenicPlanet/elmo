/**
 * The icon for a brand, competitor, or cited domain.
 *
 * Decorative by design — every surface renders the name alongside it, so the
 * mark carries no information a screen reader would otherwise miss.
 */
import { Avatar, AvatarFallback, AvatarImage } from "@workspace/ui/components/avatar";
import { cn } from "@workspace/ui/lib/utils";
import { useState } from "react";
import { faviconUrl, isLightMark, isPlaceholderIcon } from "@/lib/site-icon";

export type SiteIconSize = "xs" | "sm" | "md" | "lg";

const SIZES: Record<SiteIconSize, string> = {
	xs: "size-4",
	sm: "size-5",
	md: "size-6",
	lg: "size-8",
};

/**
 * One request size for every box: the service can answer two sizes with two
 * different icons, so a brand asked for at 32 in one place and 64 in another
 * shows up as two marks for the same thing. One URL per domain also caches
 * across every surface. 64 is 2x the largest box, so nothing is upscaled.
 */
const REQUESTED_SIZE = 64;

const LETTER_SIZES: Record<SiteIconSize, string> = {
	xs: "text-[9px]",
	sm: "text-[10px]",
	md: "text-xs",
	lg: "text-sm",
};

function readIsLightMark(image: HTMLImageElement): boolean {
	const canvas = document.createElement("canvas");
	canvas.width = image.naturalWidth;
	canvas.height = image.naturalHeight;
	const context = canvas.getContext("2d", { willReadFrequently: true });
	if (!context) return false;
	context.drawImage(image, 0, 0);
	try {
		return isLightMark(context.getImageData(0, 0, canvas.width, canvas.height).data);
	} catch {
		return false;
	}
}

export function SiteIcon({
	domain,
	name,
	size = "sm",
	className,
}: {
	/** Domain or website URL. Without one, the mark is a letter. */
	domain?: string | null;
	/** What the letter stands for when the site has no icon; the domain otherwise. */
	name?: string;
	size?: SiteIconSize;
	className?: string;
}) {
	const box = SIZES[size];
	const src = faviconUrl(domain, REQUESTED_SIZE);

	const [checkedSrc, setCheckedSrc] = useState<string | null>(null);
	const [needsBackdrop, setNeedsBackdrop] = useState(false);
	const [missingSrc, setMissingSrc] = useState<string | null>(null);
	if (checkedSrc !== src) {
		setCheckedSrc(src);
		setNeedsBackdrop(false);
	}

	const showImage = Boolean(src) && src !== missingSrc;

	const handleLoad = async (image: HTMLImageElement) => {
		setNeedsBackdrop(readIsLightMark(image));
		if (await isPlaceholderIcon(image)) setMissingSrc(src);
	};

	// Keyed so that dropping a placeholder resets the loaded state the fallback waits on.
	return (
		<Avatar
			key={showImage ? "image" : "letter"}
			aria-hidden="true"
			className={cn("shrink-0 rounded-sm", box, className)}
		>
			{showImage && src && (
				<AvatarImage
					src={src}
					alt=""
					loading="lazy"
					onLoad={(event) => handleLoad(event.currentTarget)}
					className={cn("rounded-[inherit] object-contain", needsBackdrop && "bg-foreground")}
				/>
			)}
			{/* Waiting out a request in flight beats flashing a letter on every
			    row of a table and then swapping it for an icon. Without a domain
			    there's nothing to wait for, so those fall back at once. */}
			<AvatarFallback
				delay={showImage ? 300 : 0}
				className={cn(
					"rounded-[inherit] font-semibold leading-none",
					[
						"bg-chart-1/15 text-chart-1",
						"bg-chart-2/15 text-chart-2",
						"bg-chart-3/15 text-chart-3",
						"bg-success/15 text-success",
						"bg-warning/15 text-warning",
					][(name || domain || "?").split("").reduce((n, c) => n + c.charCodeAt(0), 0) % 5],
					LETTER_SIZES[size],
				)}
			>
				{(name || domain?.replace(/^https?:\/\/(www\.)?/, "") || "?").charAt(0).toUpperCase()}
			</AvatarFallback>
		</Avatar>
	);
}
