'use client';

import { useState } from 'react';
import { isPinError } from '@/lib/api';
import { PinDialog } from './PinDialog';

type Pending = {
  title: string;
  description?: string;
  /** Does the change with the PIN. Throws if it fails. */
  run: (pin: string) => Promise<void>;
};

/**
 * Asks for the admin's PIN before a change. A wrong PIN stays in the dialog, to try again.
 * Any other failure closes it and goes to `onProblem`, because the PIN wasn't the trouble.
 */
export function usePinGate(onProblem: (error: unknown) => void, onDone: () => void) {
  const [pending, setPending] = useState<Pending | null>(null);

  const dialog = pending && (
    <PinDialog
      title={pending.title}
      description={pending.description}
      onClose={() => setPending(null)}
      onConfirm={async (pin) => {
        try {
          await pending.run(pin);
        } catch (error) {
          if (isPinError(error)) throw error;
          setPending(null);
          onProblem(error);
          return;
        }
        setPending(null);
        onDone();
      }}
    />
  );

  return { ask: setPending, dialog };
}
