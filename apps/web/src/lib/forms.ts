export type ErrorKey = 'required' | 'phone' | 'email' | 'password' | 'region';
export type FieldErrors = Record<string, ErrorKey>;

/** Trimmed text of one field. Passwords should be read untrimmed, with `raw`. */
export function fieldText(form: HTMLFormElement, name: string, raw = false): string {
  const value = new FormData(form).get(name);
  if (typeof value !== 'string') return '';
  return raw ? value : value.trim();
}

const SPECIFIC = ['phone', 'email', 'password'] as const;

/** Names the problem for each field that failed. Zod's own messages aren't translated. */
export function fieldErrors(
  issues: readonly { path: PropertyKey[] }[],
  form: HTMLFormElement,
): FieldErrors {
  const errors: FieldErrors = {};
  for (const { path } of issues) {
    const name = String(path.at(-1));
    // The delivery zone follows from the region, so a missing zone is a region problem.
    if (name === 'region' || name === 'shippingZoneId') errors.region = 'region';
    else if (!fieldText(form, name)) errors[name] = 'required';
    else errors[name] = SPECIFIC.find((key) => key === name) ?? 'required';
  }
  return errors;
}

export function focusFirstError(form: HTMLFormElement, errors: FieldErrors) {
  const first = [...form.elements].find((el) => (el.getAttribute('name') ?? '') in errors);
  if (first instanceof HTMLElement) first.focus();
}
