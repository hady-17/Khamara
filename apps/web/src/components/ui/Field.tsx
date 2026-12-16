import { cx } from '@/lib/utils';

type FieldProps = {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  className?: string;
};

const controlClass = (error?: string) =>
  cx(
    'min-h-12 w-full rounded-lg border bg-white/60 px-4 py-2.5 placeholder:text-espresso/60',
    error ? 'border-burgundy ring-1 ring-burgundy' : 'border-espresso/35',
  );

const describe = ({ name, hint, error }: FieldProps) => ({
  id: name,
  name,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${name}-error` : hint ? `${name}-hint` : undefined,
});

/** Label above, then the control, then either its error or its hint. */
function Field({
  label,
  name,
  hint,
  error,
  className,
  children,
}: FieldProps & React.PropsWithChildren) {
  return (
    <div className={className}>
      <label htmlFor={name} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="mt-1.5 text-sm font-medium text-burgundy">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${name}-hint`} className="mt-1.5 text-sm text-espresso/80">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

type Control<T extends 'input' | 'select' | 'textarea'> = FieldProps &
  Omit<React.ComponentProps<T>, keyof FieldProps>;

export function Input({ label, name, hint, error, className, ...props }: Control<'input'>) {
  const field = { label, name, hint, error, className };
  return (
    <Field {...field}>
      <input {...describe(field)} {...props} className={controlClass(error)} />
    </Field>
  );
}

export function Textarea({ label, name, hint, error, className, ...props }: Control<'textarea'>) {
  const field = { label, name, hint, error, className };
  return (
    <Field {...field}>
      <textarea rows={3} {...describe(field)} {...props} className={controlClass(error)} />
    </Field>
  );
}

export function Select({ label, name, hint, error, className, ...props }: Control<'select'>) {
  const field = { label, name, hint, error, className };
  return (
    <Field {...field}>
      <select {...describe(field)} {...props} className={controlClass(error)} />
    </Field>
  );
}
