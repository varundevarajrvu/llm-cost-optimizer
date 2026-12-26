import { BRAND_ICONS, type BrandIconName } from "@/content/brand-icons";

/** Always decoration: the control or heading around it carries the name as text. */
export function BrandIcon({ name, size = 20 }: { name: BrandIconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden>
      <path d={BRAND_ICONS[name]} />
    </svg>
  );
}
