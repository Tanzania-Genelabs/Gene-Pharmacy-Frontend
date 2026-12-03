import Image from "next/image";

export function BrandMark({ size = 56, className }: { size?: number; className?: string }) {
  return (
    <Image
      src="/icons/gene-pharmacy-192.png"
      alt=""
      width={size}
      height={size}
      className={className}
      unoptimized
    />
  );
}
