import { Chip } from '@/components/ink';

/**
 * A price rise. The starburst seal is retired (DESIGN.md › Price rise): this is now the plain danger chip,
 * 28 high, `dangerSoft` fill and `danger` text ("+17%"). Kept under the old name so call sites keep working;
 * `size` is ignored.
 */
export function Burst({ label }: { label: string; size?: number }) {
  return <Chip label={label} tone="danger" />;
}
