'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ALL_SIZES } from '@/lib/catalog';
import { addOption, cellKey, type GridState } from '@/lib/variant-grid';
import { cx } from '@/lib/utils';
import { COLOR_NAMES, colorHex, colorLabel, sizeLabel } from '@/lib/variants';
import { Button } from '@/components/ui/Button';

type Props = { grid: GridState; onChange: (grid: GridState) => void; problem?: string };

export function VariantGrid({ grid, onChange, problem }: Props) {
  const t = useTranslations('Admin.products');
  const locale = useLocale();
  const colorOptions = [...COLOR_NAMES, ...grid.extraColors];
  const sizeOptions = [...ALL_SIZES, ...grid.extraSizes];

  return (
    <div className="space-y-6">
      <Choices
        legend={t('colors')}
        options={colorOptions}
        chosen={grid.colors}
        onChange={(colors) => onChange({ ...grid, colors })}
        render={(color) => (
          <>
            <span
              className="size-5 rounded-full ring-1 ring-espresso/25"
              style={{ backgroundColor: colorHex(color) }}
            />
            {colorLabel(color, locale)}
          </>
        )}
        other={{
          label: t('otherColor'),
          add: t('addOther'),
          onAdd: (text) => onChange(addOption(grid, 'color', text)),
        }}
      />
      <Choices
        legend={t('sizes')}
        options={sizeOptions}
        chosen={grid.sizes}
        onChange={(sizes) => onChange({ ...grid, sizes })}
        render={(size) => sizeLabel(size, locale)}
        other={{
          label: t('otherSize'),
          add: t('addOther'),
          onAdd: (text) => onChange(addOption(grid, 'size', text)),
        }}
      />

      {grid.colors.length > 0 && grid.sizes.length > 0 && (
        <fieldset>
          <legend className="mb-1 font-medium">{t('quantities')}</legend>
          <p className="mb-3 text-espresso/80">{t('quantitiesHint')}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[24rem]">
              <thead>
                <tr className="border-b border-foil [&>th]:pe-3 [&>th]:pb-2.5 [&>th]:text-start [&>th]:font-medium">
                  <th scope="col">
                    <span className="sr-only">{t('color')}</span>
                  </th>
                  {grid.sizes.map((size) => (
                    <th key={size} scope="col">
                      {sizeLabel(size, locale)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.colors.map((color) => (
                  <tr key={color} className="border-b border-foil/30">
                    <th scope="row" className="py-2.5 pe-4 text-start font-normal">
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <span
                          className="size-5 shrink-0 rounded-full ring-1 ring-espresso/25"
                          style={{ backgroundColor: colorHex(color) }}
                        />
                        {colorLabel(color, locale)}
                      </span>
                    </th>
                    {grid.sizes.map((size) => {
                      const key = cellKey(color, size);
                      return (
                        <td key={size} className="py-2.5 pe-3">
                          <input
                            id={`qty-${key}`}
                            aria-label={`${t('piecesIn')} ${colorLabel(color, locale)} ${sizeLabel(size, locale)}`}
                            value={grid.quantities[key] ?? ''}
                            onChange={(event) =>
                              onChange({
                                ...grid,
                                quantities: { ...grid.quantities, [key]: event.target.value },
                              })
                            }
                            inputMode="numeric"
                            dir="ltr"
                            placeholder="–"
                            className="min-h-11 w-20 rounded-lg border border-espresso/35 bg-white/60 px-3 placeholder:text-espresso/60"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </fieldset>
      )}
      <p role="alert" className="font-medium text-burgundy empty:hidden">
        {problem}
      </p>
    </div>
  );
}

type ChoicesProps = {
  legend: string;
  options: readonly string[];
  chosen: string[];
  onChange: (chosen: string[]) => void;
  render: (option: string) => React.ReactNode;
  /** A box to type something that isn't in the list. */
  other: { label: string; add: string; onAdd: (text: string) => void };
};

function Choices({ legend, options, chosen, onChange, render, other }: ChoicesProps) {
  const [text, setText] = useState('');
  const add = () => {
    other.onAdd(text);
    setText('');
  };
  return (
    <fieldset>
      <legend className="mb-2.5 font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2.5">
        {options.map((option) => {
          const checked = chosen.includes(option);
          return (
            <label
              key={option}
              className={cx(
                'relative flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border px-4',
                'has-focus-visible:outline-2 has-focus-visible:outline-offset-3 has-focus-visible:outline-foil-deep',
                checked
                  ? 'border-forest bg-forest text-ivory'
                  : 'border-espresso/35 hover:border-forest',
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                onChange={() =>
                  // Kept in the order they're listed, whatever order they were picked in.
                  onChange(options.filter((o) => (o === option ? !checked : chosen.includes(o))))
                }
              />
              {render(option)}
            </label>
          );
        })}
      </div>
      <div className="mt-3 flex max-w-sm items-center gap-2.5">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter adds it here; it must not save the whole product.
            if (event.key !== 'Enter') return;
            event.preventDefault();
            add();
          }}
          aria-label={other.label}
          placeholder={other.label}
          maxLength={32}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-espresso/35 bg-white/60 px-3 placeholder:text-espresso/60"
        />
        <Button type="button" variant="outline" onClick={add} disabled={text.trim() === ''}>
          {other.add}
        </Button>
      </div>
    </fieldset>
  );
}
