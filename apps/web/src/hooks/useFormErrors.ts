'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { z } from 'zod';
import { fieldErrors, focusFirstError, type FieldErrors } from '@/lib/forms';

/** Checks a form against one of the API's schemas and keeps track of what to fix. */
export function useFormErrors() {
  const t = useTranslations('Forms.errors');
  const [errors, setErrors] = useState<FieldErrors>({});

  return {
    hasErrors: Object.keys(errors).length > 0,

    /** The parsed input, or null after marking the fields to fix and focusing the first. */
    check: <T>(schema: z.ZodType<T>, input: unknown, form: HTMLFormElement): T | null => {
      const result = schema.safeParse(input);
      const found = result.success ? {} : fieldErrors(result.error.issues, form);
      setErrors(found);
      if (result.success) return result.data;
      focusFirstError(form, found);
      return null;
    },

    /** For the form's onInput: a message goes away once its field is being fixed. */
    clearOnInput: (event: React.FormEvent) => {
      const name = (event.target as HTMLElement).getAttribute('name') ?? '';
      if (name in errors) {
        setErrors(Object.fromEntries(Object.entries(errors).filter(([key]) => key !== name)));
      }
    },

    /** Props for a field: its name, and its message if there's something to fix. */
    field: (name: string) => {
      const key = errors[name];
      return { name, error: key && t(key) };
    },
  };
}
