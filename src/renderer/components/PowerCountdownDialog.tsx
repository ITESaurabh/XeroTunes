import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Typography } from '@mui/material';
import AppDialog from './AppDialog';
import { POWER_COUNTDOWN_MS } from '../utils/sleepTimer';
import type { PowerAction } from '../../main/utils/powerCommand';

const { ipcRenderer } = window.require('electron');

export interface PowerRequest {
  action: PowerAction;
  force: boolean;
}

const TEXT: Record<PowerAction, { pending: string; now: string; busy: string; failed: string }> = {
  sleep: {
    pending: 'Your computer will go to sleep in',
    now: 'Sleep now',
    busy: 'Going to sleep…',
    failed: "Couldn't put the computer to sleep",
  },
  signout: {
    pending: "You'll be signed out in",
    now: 'Sign out now',
    busy: 'Signing out…',
    failed: "Couldn't sign you out",
  },
  shutdown: {
    pending: 'Your computer will shut down in',
    now: 'Shut down now',
    busy: 'Shutting down…',
    failed: "Couldn't shut down the computer",
  },
};

/** Mounted per request, so each one gets a fresh countdown. */
const Countdown: React.FC<{ request: PowerRequest; onClose: () => void }> = ({
  request,
  onClose,
}) => {
  const text = TEXT[request.action];
  const [endsAt] = useState(() => Date.now() + POWER_COUNTDOWN_MS);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const sentRef = useRef(false);

  const run = useCallback(() => {
    if (sentRef.current) return;
    sentRef.current = true;
    setSent(true);
    void ipcRenderer
      .invoke('sleep-timer-power', request)
      .then((res: { error?: string }) => {
        // Sleep returns once the computer wakes; a cancelled sign out returns too.
        if (res?.error) setError(res.error);
        else onClose();
      })
      .catch((err: Error) => setError(err.message));
  }, [request, onClose]);

  // Clock time: a hidden window runs this about once a second.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  useEffect(() => {
    if (left === 0) run();
  }, [left, run]);

  return (
    <AppDialog
      open
      onClose={onClose}
      title="Sleep timer"
      maxWidth="xs"
      fullScreenOnMobile={false}
      actions={
        error ? (
          <Button onClick={onClose}>Close</Button>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="contained" onClick={run} disabled={sent}>
              {text.now}
            </Button>
          </>
        )
      }
    >
      <Typography>
        {error ? `${text.failed}: ${error}` : sent ? text.busy : `${text.pending} ${left} s.`}
      </Typography>
    </AppDialog>
  );
};

const PowerCountdownDialog: React.FC<{ request: PowerRequest | null; onClose: () => void }> = ({
  request,
  onClose,
}) => (request ? <Countdown request={request} onClose={onClose} /> : null);

export default PowerCountdownDialog;
