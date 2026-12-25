import React from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
  TextField,
} from '@mui/material';
import { Icon } from '@iconify/react';
import scrobbleIcon from '@iconify/icons-fluent/cloud-sync-24-regular';
import XTSwitch from '../../components/XTSwitch';
import { useIpc } from '../../state/ipc';
import { usePrivateMode } from '../../utils/privateMode';
import { useConfirm } from '../../utils/useConfirm';
import { APP_DISPLAY_NAME } from '../../../config/constants';
import type {
  ProviderStatus,
  ScrobblerStatus,
  ScrobbleProvider,
} from '../../../main/modules/Scrobbler';

const SCROBBLER_BLURBS: Record<ScrobbleProvider, string> = {
  lastfm: 'Send plays to your Last.fm profile',
  librefm: 'The free, open Last.fm alternative',
  listenbrainz: 'Paste the user token from listenbrainz.org/settings',
  gnufm: 'Any self-hosted GNU FM instance',
  'listenbrainz-custom': 'Your own ListenBrainz server',
};

interface ScrobblerRowProps {
  status: ProviderStatus;
  busy: boolean;
  awaitingApproval: boolean;
  actionError: string | null;
  onToggle: (enabled: boolean) => void;
  onDisconnect: () => void;
  onStartWebAuth: (baseUrl: string) => void;
  onFinishWebAuth: () => void;
  onConnectToken: (token: string, baseUrl: string) => void;
  /** Private mode is on: the switch shows off, and the saved choice comes back after. */
  paused: boolean;
}

const ScrobblerRow: React.FC<ScrobblerRowProps> = ({
  status,
  busy,
  awaitingApproval,
  actionError,
  onToggle,
  onDisconnect,
  onStartWebAuth,
  onFinishWebAuth,
  onConnectToken,
  paused,
}) => {
  const [baseUrl, setBaseUrl] = React.useState(status.baseUrl ?? '');
  const [token, setToken] = React.useState('');
  const tokenAuth = status.protocol === 'listenbrainz';

  const secondary = !status.configured
    ? 'This build ships without Last.fm API credentials'
    : status.connected
      ? `Connected as ${status.username ?? 'your account'}${
          status.pending ? ` - ${status.pending} waiting to send` : ''
        }${paused ? ' - Paused in private mode' : ''}`
      : awaitingApproval
        ? `Approve ${APP_DISPLAY_NAME} in your browser, then finish here`
        : SCROBBLER_BLURBS[status.provider];

  const connectDisabled =
    busy ||
    !status.configured ||
    (status.selfHosted && !baseUrl.trim()) ||
    (tokenAuth && !token.trim());

  return (
    <ListItem sx={{ flexWrap: 'wrap', rowGap: 1 }}>
      <ListItemIcon>
        <Icon icon={scrobbleIcon} width={'2rem'} />
      </ListItemIcon>
      <ListItemText primary={status.label} secondary={secondary} />
      <Stack direction="row" spacing={1} alignItems="center" sx={{ ml: 'auto', mr: 0.5 }}>
        {status.connected ? (
          <>
            <XTSwitch
              checked={status.enabled && !paused}
              disabled={paused}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => onToggle(e.target.checked)}
            />
            <Button size="small" variant="outlined" disabled={busy} onClick={onDisconnect}>
              Disconnect
            </Button>
          </>
        ) : (
          <>
            {status.selfHosted && (
              <TextField
                size="small"
                placeholder="https://fm.example.org"
                value={baseUrl}
                onChange={e => setBaseUrl(e.target.value)}
                sx={{ width: 220 }}
              />
            )}
            {tokenAuth && (
              <TextField
                size="small"
                type="password"
                placeholder="User token"
                value={token}
                onChange={e => setToken(e.target.value)}
                sx={{ width: 180 }}
              />
            )}
            <Button
              size="small"
              variant={awaitingApproval ? 'contained' : 'outlined'}
              disableElevation
              disabled={connectDisabled}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : undefined}
              onClick={() => {
                if (tokenAuth) {
                  onConnectToken(token, baseUrl);
                  setToken('');
                } else if (awaitingApproval) {
                  onFinishWebAuth();
                } else {
                  onStartWebAuth(baseUrl);
                }
              }}
            >
              {awaitingApproval ? "I've approved" : 'Connect'}
            </Button>
          </>
        )}
      </Stack>
      {(actionError ?? status.lastError) && (
        <Alert severity="error" variant="outlined" sx={{ width: '100%' }}>
          {actionError ?? status.lastError}
        </Alert>
      )}
    </ListItem>
  );
};

export default function ScrobblingSettings() {
  const { invokeEventToMainProcess } = useIpc();
  const confirm = useConfirm();
  const privateMode = usePrivateMode();
  const [scrobbler, setScrobbler] = React.useState<ScrobblerStatus | null>(null);
  const [scrobblerBusy, setScrobblerBusy] = React.useState<ScrobbleProvider | null>(null);
  const [scrobblerError, setScrobblerError] = React.useState<{
    provider: ScrobbleProvider;
    message: string;
  } | null>(null);
  const [awaitingApproval, setAwaitingApproval] = React.useState<ScrobbleProvider | null>(null);

  React.useEffect(() => {
    // Submissions fail in the background with no event to listen for.
    const refresh = () => {
      invokeEventToMainProcess('scrobbler-status')
        .then((s: unknown) => setScrobbler(s as ScrobblerStatus))
        .catch(() => undefined);
    };
    refresh();
    const id = setInterval(refresh, 5000);
    return () => clearInterval(id);
  }, [invokeEventToMainProcess]);

  const runScrobblerAction = React.useCallback(
    async (provider: ScrobbleProvider, action: () => Promise<unknown>) => {
      setScrobblerBusy(provider);
      setScrobblerError(null);
      try {
        const result = await action();
        if (result) setScrobbler(result as ScrobblerStatus);
      } catch (err) {
        // ipcRenderer.invoke wraps the thrown message in its own boilerplate.
        const msg = err instanceof Error ? err.message : String(err);
        setScrobblerError({
          provider,
          message: msg.replace(/^Error invoking remote method '[^']*':\s*(Error:\s*)?/, ''),
        });
      } finally {
        setScrobblerBusy(null);
      }
    },
    []
  );

  return (
    <List>
      {(scrobbler ?? []).map(s => (
        <ScrobblerRow
          key={s.provider}
          status={s}
          busy={scrobblerBusy === s.provider}
          awaitingApproval={awaitingApproval === s.provider}
          paused={privateMode}
          actionError={scrobblerError?.provider === s.provider ? scrobblerError.message : null}
          onToggle={enabled =>
            runScrobblerAction(s.provider, () =>
              invokeEventToMainProcess('scrobbler-set-enabled', {
                provider: s.provider,
                enabled,
              })
            )
          }
          onDisconnect={async () => {
            const ok = await confirm({
              title: 'Disconnect',
              message: `Disconnect from ${s.label}?`,
              detail:
                'Your saved sign-in is removed. Listens stop being sent until you connect again.',
              confirmLabel: 'Disconnect',
              destructive: true,
            });
            if (!ok) return;
            void runScrobblerAction(s.provider, () =>
              invokeEventToMainProcess('scrobbler-disconnect', { provider: s.provider })
            );
          }}
          onStartWebAuth={baseUrl =>
            runScrobblerAction(s.provider, async () => {
              await invokeEventToMainProcess('scrobbler-auth-start', {
                provider: s.provider,
                baseUrl,
              });
              setAwaitingApproval(s.provider);
              return null;
            })
          }
          onFinishWebAuth={() =>
            runScrobblerAction(s.provider, async () => {
              const status = await invokeEventToMainProcess('scrobbler-auth-finish', {
                provider: s.provider,
              });
              setAwaitingApproval(null);
              return status;
            })
          }
          onConnectToken={(token, baseUrl) =>
            runScrobblerAction(s.provider, () =>
              invokeEventToMainProcess('scrobbler-connect-token', {
                provider: s.provider,
                token,
                baseUrl,
              })
            )
          }
        />
      ))}
    </List>
  );
}
