'use client';

import { useState } from 'react';
import type { ChangeGuard } from '@abaya/shared';
import { isPinError } from '@/lib/api';
import { PinDialog } from './PinDialog';

type Pending = {
  title: string;
  description?: string;
  /** Does the change with the PIN and the reason. Throws if it fails. */
  run: (guard: ChangeGuard) => Promise<void>;
  /** The dialog was closed without changing anything. */
  onCancel?: () => void;
};

/**
 * Asks for the admin's PIN and a reason before a change to something that exists.
 * A wrong PIN stays in the dialog, to try again. Any other failure closes it and goes
 * to `onProblem`, because the PIN wasn't the trouble. `run` handles what happens on success.
 */
export function useGuardedChange(onProblem: (error: unknown) => void) {
  const [pending, setPending] = useState<Pending | null>(null);

  const dialog = pending && (
    <PinDialog
      askReason
      title={pending.title}
      description={pending.description}
      onClose={() => {
        setPending(null);
        pending.onCancel?.();
      }}
      onConfirm={async (pin, reason) => {
        try {
          await pending.run({ pin, reason });
        } catch (error) {
          if (isPinError(error)) throw error;
          setPending(null);
          onProblem(error);
          return;
        }
        setPending(null);
      }}
    />
  );

  return { ask: setPending, dialog };
}
