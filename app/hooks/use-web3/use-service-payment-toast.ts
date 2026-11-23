import { useEffect, useRef, useState } from 'react';

import { toast } from '~/components/ui/primitives/toast';
import { useUiTranslation } from '~/lib/i18n';

const titles = {
  preparing: 'wallet.paywallCheckingAccess',
  signing: 'wallet.paywallAwaitingSignature',
  confirming: 'wallet.paywallConfirmingPayment',
  succeeded: 'wallet.legacyPaymentSuccessful',
  cancelled: 'wallet.legacyPaymentCancelled',
  failed: 'wallet.legacyPaymentFailed',
} as const;

export function useServicePaymentToast(phase: keyof typeof titles) {
  const ui = useUiTranslation();
  const active = useRef<string | null>(null);
  const [attempt, setAttempt] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (active.current) toast.close(active.current);
      active.current = null;
    };
  }, []);

  useEffect(() => {
    if (!attempt || active.current !== attempt) return;
    if (phase === 'failed' || phase === 'cancelled' || phase === 'succeeded') {
      active.current = null;
      toast.update(attempt, {
        title: ui(titles[phase]),
        type: phase === 'succeeded' ? 'success' : 'error',
        timeout: phase === 'succeeded' ? 3500 : 5000,
      });
    } else {
      toast.update(attempt, { title: ui(titles[phase]), type: 'loading', timeout: 0 });
    }
  }, [attempt, phase, ui]);

  return (start: 'preparing' | 'signing') => {
    if (active.current) return;
    const id = toast.add({ title: ui(titles[start]), type: 'loading', timeout: 0 });
    active.current = id;
    setAttempt(id);
  };
}
