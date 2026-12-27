import { MAX_STOCK } from '@abaya/shared';
import { ALL_SIZES } from './catalog';
import { parseCount } from './forms';
import { COLOR_NAMES, skuFor } from './variants';

/** What has been picked, and how many pieces of each colour and size. */
export type GridState = {
  colors: string[];
  sizes: string[];
  /** Colours and sizes typed in, on top of the lists the store knows. */
  extraColors: string[];
  extraSizes: string[];
  /** Text in each box, by colour and size. An empty box is a combination that isn't made. */
  quantities: Record<string, string>;
};

export const emptyGrid: GridState = {
  colors: [],
  sizes: [],
  extraColors: [],
  extraSizes: [],
  quantities: {},
};

export const cellKey = (color: string, size: string) => `${color}|${size}`;

export type GridVariants =
  | { variants: { color: string; size: string; sku: string; initialStock: number }[] }
  | { problem: 'pick' | 'nothing' | 'quantity'; cell?: string };

/**
 * The variants to create: every picked colour and size whose box has a number in it.
 * Boxes left empty are skipped, so "red in 56, yellow in 55" doesn't also make red in 55.
 */
export function gridVariants(slug: string, grid: GridState): GridVariants {
  if (!grid.colors.length || !grid.sizes.length) return { problem: 'pick' };
  const variants = [];
  for (const color of grid.colors) {
    for (const size of grid.sizes) {
      const text = (grid.quantities[cellKey(color, size)] ?? '').trim();
      if (text === '') continue;
      const initialStock = parseCount(text);
      if (Number.isNaN(initialStock) || initialStock > MAX_STOCK) {
        return { problem: 'quantity', cell: cellKey(color, size) };
      }
      variants.push({ color, size, sku: skuFor(slug, color, size) || '-', initialStock });
    }
  }
  return variants.length ? { variants } : { problem: 'nothing' };
}

/** "red" and "Red" are one colour: the stored name starts each word with a capital. */
const colorName = (text: string) =>
  text
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase());

/** Digits typed in Arabic become the same size as the Latin ones: "٥٥" is "55". */
const sizeName = (text: string) => {
  const trimmed = text.trim().replace(/\s+/g, ' ');
  const number = parseCount(trimmed);
  return Number.isNaN(number) ? trimmed : String(number);
};

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Adds a typed colour or size to the choices and picks it. A name that is already
 * in the list (whatever its capitals) is just picked, not added twice.
 */
export function addOption(grid: GridState, kind: 'color' | 'size', text: string): GridState {
  const isColor = kind === 'color';
  const name = (isColor ? colorName : sizeName)(text.replaceAll('|', ' '));
  if (!name || name.length > 32) return grid;
  const extras = isColor ? grid.extraColors : grid.extraSizes;
  const known = [...(isColor ? COLOR_NAMES : ALL_SIZES), ...extras].find((o) => sameName(o, name));
  const value = known ?? name;
  const nextExtras = known ? extras : [...extras, value];
  const nextOptions = [...(isColor ? COLOR_NAMES : ALL_SIZES), ...nextExtras];
  const picked = isColor ? grid.colors : grid.sizes;
  // Kept in the order they're listed, whatever order they were picked in.
  const nextPicked = nextOptions.filter((o) => o === value || picked.includes(o));
  return isColor
    ? { ...grid, colors: nextPicked, extraColors: nextExtras }
    : { ...grid, sizes: nextPicked, extraSizes: nextExtras };
}
