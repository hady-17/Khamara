export function EmptyState({
  title,
  text,
  as: Heading = 'h2',
  children,
}: React.PropsWithChildren<{
  title: string;
  text: string;
  /** h1 when it is all the page has to say, h2 when it sits under the page's own heading. */
  as?: 'h1' | 'h2';
}>) {
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <Heading className="font-display text-2xl">{title}</Heading>
      <p className="mt-2 mb-7">{text}</p>
      {children}
    </div>
  );
}
