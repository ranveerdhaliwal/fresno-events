import { useState, type CSSProperties } from "react";

import { gradientForPalette } from "@/lib/image-palette";
import { cn } from "@/lib/cn";
import { Text } from "@/components/Text";

import type { PlaceholderImageProps } from "./PlaceholderImage.types";
import styles from "./PlaceholderImage.module.css";

export function PlaceholderImage({
  paletteKey,
  label,
  className,
  imageUrl,
  alt = "",
  imageFit = "cover",
  imagePadding,
}: PlaceholderImageProps) {
  const [failed, setFailed] = useState<string>();
  if (imageUrl && failed !== imageUrl) {
    return (
      <div
        className={cn(
          styles.root,
          styles.photo,
          imageFit === "contain" && styles.contain,
          className,
        )}
        style={
          imageFit === "contain" && imagePadding !== undefined
            ? ({ "--logo-inset": `${imagePadding}px` } as CSSProperties)
            : undefined
        }
      >
        <img
          onError={() => setFailed(imageUrl)}
          src={imageUrl}
          alt={alt}
          className={styles.img}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(styles.root, styles.placeholder, className)}
      style={{ background: gradientForPalette(paletteKey) }}
      data-testid="placeholder-image"
    >
      <Text variant="eyebrow" tone="inverse" as="span" className={styles.label}>
        {label ?? paletteKey}
      </Text>
    </div>
  );
}
