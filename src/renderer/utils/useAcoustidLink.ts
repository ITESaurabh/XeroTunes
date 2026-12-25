import React from 'react';
import { useIpc } from '../state/ipc';

export interface AcoustidAccount {
  /** False in a build without an AcoustID app key, or with no fpcalc for this system. */
  supported: boolean;
  linked: boolean;
  pending: boolean;
  fpcalcReady: boolean;
}

export interface PendingLink {
  code: string;
  url: string;
  expires: number;
}

// AcoustID asks for a check "every few seconds" while the user approves.
const POLL_MS = 5000;

/**
 * Linking this computer to the user's AcoustID account: request a code, wait for the
 * approval on acoustid.org, then fetch fpcalc.
 */
export function useAcoustidLink() {
  const { invokeEventToMainProcess } = useIpc();
  const [account, setAccount] = React.useState<AcoustidAccount | null>(null);
  const [link, setLink] = React.useState<PendingLink | null>(null);
  const [busy, setBusy] = React.useState<'linking' | 'downloading' | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(() => {
    invokeEventToMainProcess('acoustid-account')
      .then(a => setAccount(a as AcoustidAccount))
      .catch(() => undefined);
  }, [invokeEventToMainProcess]);

  React.useEffect(refresh, [refresh]);

  const fetchFpcalc = React.useCallback(async () => {
    setBusy('downloading');
    setError(null);
    const res = (await invokeEventToMainProcess('acoustid-fpcalc')) as {
      ready: boolean;
      error?: string;
    };
    setBusy(null);
    if (!res.ready) setError(res.error ?? 'Could not download fpcalc.');
    refresh();
  }, [invokeEventToMainProcess, refresh]);

  const disconnect = React.useCallback(async () => {
    setLink(null);
    await invokeEventToMainProcess('acoustid-unlink');
    refresh();
  }, [invokeEventToMainProcess, refresh]);

  React.useEffect(() => {
    if (!link) return;
    const poll = async () => {
      if (Date.now() > link.expires) {
        clearInterval(timer);
        setError('The code ran out before it was approved. Connect again for a new one.');
        await disconnect();
        return;
      }
      const { state } = (await invokeEventToMainProcess('acoustid-link-status')) as {
        state: string;
      };
      if (state === 'pending') return;
      clearInterval(timer);
      setLink(null);
      if (state === 'approved') {
        await fetchFpcalc();
      } else {
        setError(
          state === 'declined'
            ? 'The request was declined on acoustid.org.'
            : "The link didn't go through. Connect again for a new code."
        );
        refresh();
      }
    };
    const timer = setInterval(() => void poll().catch(() => undefined), POLL_MS);
    return () => clearInterval(timer);
  }, [link, invokeEventToMainProcess, fetchFpcalc, disconnect, refresh]);

  const connect = React.useCallback(async () => {
    setBusy('linking');
    setError(null);
    const res = (await invokeEventToMainProcess('acoustid-link')) as {
      status: string;
    } & Partial<PendingLink>;
    setBusy(null);
    if (res.status === 'ok' && res.code && res.url && res.expires) {
      setLink({ code: res.code, url: res.url, expires: res.expires });
    } else {
      setError(
        res.status === 'offline'
          ? "You're offline. Connect once you're back online."
          : "AcoustID didn't answer. Try again in a minute."
      );
    }
  }, [invokeEventToMainProcess]);

  const ready = !!account?.linked && !!account.fpcalcReady;
  return { account, ready, link, busy, error, connect, disconnect, fetchFpcalc };
}
