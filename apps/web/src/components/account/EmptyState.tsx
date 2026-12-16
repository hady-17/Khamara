export function EmptyState({
  title,
  text,
  children,
}: React.PropsWithChildren<{ title: string; text: string }>) {
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <p className="font-display text-2xl">{title}</p>
      <p className="mt-2 mb-7">{text}</p>
      {children}
    </div>
  );
}
