import React from 'react';
import {
  Box,
  Button,
  Collapse,
  Link,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
} from '@mui/material';
import { Icon } from '@iconify/react';
import tagIcon from '@iconify/icons-fluent/tag-24-regular';
import imageIcon from '@iconify/icons-fluent/image-24-regular';
import fingerprintIcon from '@iconify/icons-fluent/fingerprint-24-regular';
import XTSwitch from '../../components/XTSwitch';
import { useIpc } from '../../state/ipc';
import {
  getCoverArtLookup,
  getMusicBrainzLookup,
  setCoverArtLookup,
  setMusicBrainzLookup,
} from '../../utils/LocStoreUtil';
import { useAcoustidLink } from '../../utils/useAcoustidLink';
import { featureGroupSx, subOptionsSx } from './settingsSx';

/** MusicBrainz, Cover Art Archive and AcoustID, in Settings > Online Lookups. */
export default function OnlineTagsSettings() {
  const { sendEventToMainProcess } = useIpc();
  const [mbOn, setMbOn] = React.useState<boolean>(getMusicBrainzLookup);
  const [coverOn, setCoverOn] = React.useState<boolean>(getCoverArtLookup);
  const { account, link, busy, error, connect, disconnect, fetchFpcalc } = useAcoustidLink();

  const linked = !!account?.linked;

  const identifyText = (): React.ReactNode => {
    if (!account) return '';
    if (!account.supported) return 'Not available in this build';
    if (link) {
      return (
        <>
          Enter code <strong>{link.code}</strong> on{' '}
          <Link
            component="button"
            onClick={() => sendEventToMainProcess('open-external', { url: link.url })}
            sx={{ verticalAlign: 'baseline' }}
          >
            acoustid.org
          </Link>{' '}
          to approve this computer.
        </>
      );
    }
    if (busy === 'downloading') return 'Downloading fpcalc from GitHub…';
    if (error) return error;
    if (linked && account.fpcalcReady) {
      return "Connected. Sends AcoustID an audio fingerprint and the song's length.";
    }
    if (linked) return "Connected, but fpcalc isn't downloaded yet.";
    return "Sends AcoustID an audio fingerprint and the song's length. Downloads fpcalc (2 MB) from GitHub.";
  };

  return (
    <Box component="li" sx={featureGroupSx}>
      <List disablePadding>
        <ListItem>
          <ListItemIcon>
            <Icon icon={tagIcon} width={'2rem'} />
          </ListItemIcon>
          <ListItemText
            id="switch-list-label-musicbrainz"
            primary="Tags from MusicBrainz"
            secondary="Find tags in Tag Manager. Shares the artists, albums and titles it searches for."
          />
          <XTSwitch
            checked={mbOn}
            onChange={e => {
              setMbOn(e.target.checked);
              setMusicBrainzLookup(e.target.checked);
            }}
            inputProps={{ 'aria-labelledby': 'switch-list-label-musicbrainz' }}
            sx={{ mr: 0.5 }}
          />
        </ListItem>
        <Collapse in={mbOn} unmountOnExit>
          <List disablePadding sx={subOptionsSx}>
            <ListItem>
              <ListItemIcon>
                <Icon icon={imageIcon} width={'1.5rem'} />
              </ListItemIcon>
              <ListItemText
                id="switch-list-label-cover-art"
                primary="Covers from Cover Art Archive"
                secondary="Add the album's cover along with its tags. Shares the release you picked."
              />
              <XTSwitch
                checked={coverOn}
                onChange={e => {
                  setCoverOn(e.target.checked);
                  setCoverArtLookup(e.target.checked);
                }}
                inputProps={{ 'aria-labelledby': 'switch-list-label-cover-art' }}
                sx={{ mr: 0.5 }}
              />
            </ListItem>
            <ListItem>
              <ListItemIcon>
                <Icon icon={fingerprintIcon} width={'1.5rem'} />
              </ListItemIcon>
              <ListItemText primary="Identify songs by sound" secondary={identifyText()} />
              <Stack direction="row" spacing={1} sx={{ mr: 0.5, flexShrink: 0 }}>
                {linked && !account?.fpcalcReady && (
                  <Button variant="outlined" size="small" disabled={!!busy} onClick={fetchFpcalc}>
                    Retry
                  </Button>
                )}
                {linked || link ? (
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={busy === 'downloading'}
                    onClick={disconnect}
                  >
                    {link ? 'Cancel' : 'Disconnect'}
                  </Button>
                ) : (
                  <Button
                    variant="outlined"
                    size="small"
                    disabled={!account?.supported || !!busy}
                    onClick={connect}
                  >
                    Connect
                  </Button>
                )}
              </Stack>
            </ListItem>
          </List>
        </Collapse>
      </List>
    </Box>
  );
}
