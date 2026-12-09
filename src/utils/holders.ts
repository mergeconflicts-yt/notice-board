import { seeded } from './id';

/** How a note is pinned to the fridge. Mirrors the drawers in Pin.tsx. */
export type HolderStyle = 'magnet' | 'pink' | 'gingham' | 'clip' | 'hazard' | 'bow';

const HOLDER_STYLES: readonly HolderStyle[] = [
  'magnet',
  'pink',
  'gingham',
  'clip',
  'hazard',
  'bow',
];

export function holderStyleFor(value: unknown): HolderStyle {
  return typeof value === 'string' && (HOLDER_STYLES as readonly string[]).includes(value)
    ? (value as HolderStyle)
    : 'magnet';
}

/**
 * Every holder a pack can use. `spec.holders` is the preferred list; the
 * older single `spec.holder` still works. Unknown values fall back to magnet.
 */
export function holderStylesForSpec(
  spec: { holder?: unknown; holders?: unknown } | null | undefined,
): HolderStyle[] {
  const raw =
    Array.isArray(spec?.holders) && spec.holders.length > 0
      ? spec.holders
      : spec?.holder === undefined || spec?.holder === null
        ? []
        : [spec.holder];
  const styles = raw
    .map(holderStyleFor)
    .filter((style, index, list) => list.indexOf(style) === index);
  return styles.length > 0 ? styles : ['magnet'];
}

/**
 * Resolve one pin for a note. An explicit per-paper fastener wins; otherwise
 * pick evenly from the pack's holder list using a stable per-note seed, so a
 * note never changes pin between renders.
 */
export function pickHolder(
  styles: HolderStyle[],
  seed: string,
  preferred?: unknown,
): HolderStyle {
  if (preferred !== undefined && preferred !== null) return holderStyleFor(preferred);
  if (styles.length <= 1) return styles[0] ?? 'magnet';
  const rand = seeded(seed);
  const index = Math.floor(rand() * styles.length);
  return styles[index] ?? styles[0];
}
