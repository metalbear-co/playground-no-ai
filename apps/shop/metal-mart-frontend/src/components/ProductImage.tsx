"use client";

import { useEffect, useMemo, useState } from "react";
import { CldImage } from "next-cloudinary";
import { resolveCloudinaryId } from "@/lib/cloudinary";

/**
 * Renders a product image. Uses CldImage for Cloudinary public IDs (optimized delivery),
 * or a regular img for full URLs (e.g. placeholders, external sources).
 *
 * Store Cloudinary public IDs in inventory (e.g. "Metal Mart/samples/mirrord-logo")
 * or full URLs for backwards compatibility.
 */
type ProductImageProps = {
  src: string;
  fallbackSrcs?: string[];
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
};

function isCloudinaryId(src: string): boolean {
  return !src.startsWith("http://") && !src.startsWith("https://");
}

export default function ProductImage({
  src,
  fallbackSrcs,
  alt,
  className,
  width,
  height,
  fill,
  sizes,
  priority,
}: ProductImageProps) {
  const candidateSources = useMemo(() => {
    const unique = new Set<string>();
    for (const value of [src, ...(fallbackSrcs ?? [])]) {
      if (value) unique.add(value);
    }
    return Array.from(unique);
  }, [fallbackSrcs, src]);

  const [currentSourceIndex, setCurrentSourceIndex] = useState(0);

  useEffect(() => {
    setCurrentSourceIndex(0);
  }, [candidateSources]);

  const activeSrc = candidateSources[currentSourceIndex] ?? src;
  const activeHasFallback = currentSourceIndex < candidateSources.length - 1;

  const handleError = () => {
    if (!activeHasFallback) return;
    setCurrentSourceIndex((prev) => Math.min(prev + 1, candidateSources.length - 1));
  };

  const useCloudinary =
    typeof process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME === "string" &&
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME.length > 0 &&
    isCloudinaryId(activeSrc);

  if (useCloudinary) {
    return (
      <CldImage
        key={activeSrc}
        src={resolveCloudinaryId(activeSrc)}
        alt={alt}
        className={className}
        width={fill ? undefined : width ?? 400}
        height={fill ? undefined : height ?? 400}
        fill={fill}
        sizes={sizes}
        priority={priority}
        onError={handleError}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={activeSrc} alt={alt} className={className} onError={handleError} />
  );
}
