import { formatMoney } from '@/lib/formatters';

/** A price. Always reads left to right, so "$45" isn't flipped inside Arabic text. */
export function Price({ amount, className }: { amount: number; className?: string }) {
  return (
    <bdi dir="ltr" className={className}>
      {formatMoney(amount)}
    </bdi>
  );
}
