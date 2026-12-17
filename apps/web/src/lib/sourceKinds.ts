import type { SourceKind } from './brandGuides';

/** Badge label per source kind, shared by the brand page and FormatCard. */
export const KIND_LABEL: Record<SourceKind, string> = {
  manufacturer: 'Manufacturer',
  reference: 'Reference',
  community: 'Community',
  book: 'Book',
  field: 'Field evidence',
};

/**
 * Badge colours per source kind. `field` reuses the community paper-sunken
 * palette with a dashed border, so it reads as its own class without a new
 * colour.
 */
export const KIND_STYLE: Record<SourceKind, string> = {
  manufacturer: 'bg-sage-faint text-sage dark:bg-sage-faint-dark dark:text-sage-dark-text',
  reference: 'bg-ochre-faint text-ochre dark:bg-ochre-faint-dark dark:text-ochre-dark-text',
  community: 'bg-paper-sunken text-ink-soft dark:bg-espresso-sunken dark:text-cream-soft',
  book: 'bg-rust-faint text-rust dark:bg-amber-faint dark:text-amber',
  field:
    'border border-dashed border-ink-faint bg-paper-sunken text-ink-soft dark:border-cream-faint dark:bg-espresso-sunken dark:text-cream-soft',
};
