import { createProductSchema, MAX_STOCK } from '@abaya/shared';
import { describe, expect, it } from 'vitest';
import { addOption, cellKey, emptyGrid, gridVariants, type GridState } from '../lib/variant-grid';

const grid = (patch: Partial<GridState>): GridState => ({ ...emptyGrid, ...patch });
const quantities = (entries: [string, string, string][]) =>
  Object.fromEntries(entries.map(([color, size, text]) => [cellKey(color, size), text]));

describe('variants from the colour and size grid', () => {
  it('makes a different number of pieces for each colour and size', () => {
    // Red in 56: 100 pieces. Yellow in 55: 50 pieces. Nothing else.
    const result = gridVariants(
      'classic',
      grid({
        colors: ['Red', 'Yellow'],
        sizes: ['55', '56'],
        quantities: quantities([
          ['Red', '56', '100'],
          ['Yellow', '55', '50'],
        ]),
      }),
    );
    expect(result).toEqual({
      variants: [
        { color: 'Red', size: '56', sku: 'CLASSIC-RED-56', initialStock: 100 },
        { color: 'Yellow', size: '55', sku: 'CLASSIC-YELLOW-55', initialStock: 50 },
      ],
    });
  });

  it('is accepted by the API’s product schema', () => {
    const made = gridVariants(
      'classic',
      grid({
        colors: ['Red', 'Yellow'],
        sizes: ['55', '56'],
        quantities: quantities([
          ['Red', '56', '100'],
          ['Yellow', '55', '50'],
        ]),
      }),
    );
    const product = {
      slug: 'classic',
      nameEn: 'Classic',
      nameAr: 'كلاسيك',
      categoryId: '7d0f3c52-6a0b-4b58-9a3e-0d6c3c1f2a11',
      basePrice: 2500,
      variants: 'variants' in made ? made.variants : [],
    };
    expect(createProductSchema.safeParse(product).success).toBe(true);
  });

  it('keeps 0 as a sold-out piece, and skips an empty box or spaces', () => {
    const result = gridVariants(
      'a',
      grid({
        colors: ['Red'],
        sizes: ['54', '56', '58'],
        quantities: quantities([
          ['Red', '54', '0'],
          ['Red', '56', ''],
          ['Red', '58', '   '],
        ]),
      }),
    );
    expect(result).toMatchObject({ variants: [{ size: '54', initialStock: 0 }] });
    expect('variants' in result && result.variants).toHaveLength(1);
  });

  it('reads Arabic digits', () => {
    const result = gridVariants(
      'a',
      grid({ colors: ['Red'], sizes: ['56'], quantities: quantities([['Red', '56', '٥٠']]) }),
    );
    expect(result).toMatchObject({ variants: [{ initialStock: 50 }] });
  });

  it('ignores a box for a colour or size that was unticked', () => {
    const result = gridVariants(
      'a',
      grid({
        colors: ['Red'],
        sizes: ['56'],
        quantities: quantities([
          ['Red', '56', '5'],
          ['Yellow', '56', '9'],
          ['Red', '58', '9'],
        ]),
      }),
    );
    expect('variants' in result && result.variants).toHaveLength(1);
  });

  it('asks for a colour and a size first', () => {
    expect(gridVariants('a', grid({ sizes: ['56'] }))).toEqual({ problem: 'pick' });
    expect(gridVariants('a', grid({ colors: ['Red'] }))).toEqual({ problem: 'pick' });
  });

  it('asks for at least one number', () => {
    expect(gridVariants('a', grid({ colors: ['Red'], sizes: ['56'] }))).toEqual({
      problem: 'nothing',
    });
  });

  it.each([['ten'], ['5.5'], ['-3'], [String(MAX_STOCK + 1)]])(
    'points at the box with "%s"',
    (text) => {
      expect(
        gridVariants(
          'a',
          grid({ colors: ['Red'], sizes: ['56'], quantities: quantities([['Red', '56', text]]) }),
        ),
      ).toEqual({ problem: 'quantity', cell: cellKey('Red', '56') });
    },
  );
});

describe('adding a colour or size that is typed in', () => {
  it('adds a new size and picks it, in the listed order', () => {
    const next = addOption(grid({ sizes: ['56'] }), 'size', ' 55 ');
    expect(next.extraSizes).toEqual(['55']);
    expect(next.sizes).toEqual(['56', '55']);
  });

  it('writes a typed colour the way the store names colours', () => {
    expect(addOption(emptyGrid, 'color', 'dusty  rose').extraColors).toEqual(['Dusty Rose']);
  });

  it('picks a known colour instead of adding it again, whatever the capitals', () => {
    const next = addOption(grid({ colors: ['Black'] }), 'color', 'RED');
    expect(next.extraColors).toEqual([]);
    // Listed order: Black comes before Red.
    expect(next.colors).toEqual(['Black', 'Red']);
  });

  it('does not add the same typed size twice', () => {
    const once = addOption(emptyGrid, 'size', '55');
    const twice = addOption(once, 'size', '٥٥');
    expect(twice.extraSizes).toEqual(['55']);
    expect(twice.sizes).toEqual(['55']);
  });

  it('ignores an empty or too long name', () => {
    expect(addOption(emptyGrid, 'color', '   ')).toBe(emptyGrid);
    expect(addOption(emptyGrid, 'size', 'x'.repeat(33))).toBe(emptyGrid);
  });

  it('keeps "|" out of names, which would break the quantity boxes', () => {
    expect(addOption(emptyGrid, 'color', 'a|b').extraColors).toEqual(['A B']);
  });
});
