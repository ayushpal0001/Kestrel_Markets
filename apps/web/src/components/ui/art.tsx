import { cn } from "@/lib/utils";

export function Art({
  src,
  alt,
  className,
  decorative = false,
  eager = false,
}: {
  src: string;
  alt: string;
  className?: string;
  decorative?: boolean;
  eager?: boolean;
}) {
  return (
    <img
      src={`/images/${src}`}
      alt={decorative ? "" : alt}
      aria-hidden={decorative || undefined}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={cn("h-auto w-full", className)}
    />
  );
}