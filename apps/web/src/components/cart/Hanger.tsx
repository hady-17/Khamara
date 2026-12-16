/** A slim rose gold hanger. The hook's top edge is the top of the drawing. */
export function Hanger({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 62"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M71 13a9 9 0 1 1 12 8.5c-2 .8-3 2.2-3 4.5V29" />
      <path d="M80 29 13 53c-5 1.8-4 7 1 7h132c5 0 6-5.2 1-7z" />
    </svg>
  );
}
