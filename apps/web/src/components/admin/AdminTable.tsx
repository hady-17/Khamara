import { cx } from '@/lib/utils';

type Column = {
  key: string;
  label: string;
  /** Numbers line up on the far side. */
  end?: boolean;
  /** Left out on narrow screens. Show the value elsewhere in the row if it matters. */
  wide?: boolean;
  /** Read out, but not shown. */
  srOnly?: boolean;
};

/** Classes a cell shares with its column's heading. */
export const cellClass = ({ end, wide }: Pick<Column, 'end' | 'wide'> = {}) =>
  cx(
    'px-2 py-3.5 first:ps-4 last:pe-4 sm:px-3 sm:first:ps-5 sm:last:pe-5',
    end && 'text-end tabular-nums',
    wide && 'max-md:hidden',
  );

/** A list on a sheet of paper. Pass the rows as <tr> elements. */
export function AdminTable({
  columns,
  label,
  children,
}: {
  columns: Column[];
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative overflow-x-auto rounded-2xl border border-foil/30 bg-paper shadow-rest">
      <table className="w-full text-start" aria-label={label}>
        <thead>
          <tr className="border-b border-foil">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cx(cellClass(column), !column.end && 'text-start', 'font-medium')}
              >
                <span className={column.srOnly ? 'sr-only' : undefined}>{column.label}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-foil/30 [&>tr:not(:last-child)]:border-b">{children}</tbody>
      </table>
    </div>
  );
}
