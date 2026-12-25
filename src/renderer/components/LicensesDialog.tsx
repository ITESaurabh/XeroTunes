import React from 'react';
import { Box, Button, Link, Typography } from '@mui/material';
import AppDialog from './AppDialog';
import { useIpc } from '../state/ipc';
import { REPO_URL } from '../../config/constants';

interface LicenseGroup {
  license: string;
  text: string;
  packages: { name: string; version: string; license: string; notices: string[] }[];
}

interface LicensesDialogProps {
  open: boolean;
  onClose: () => void;
}

const sectionId = (i: number) => `license-${i}`;
const packageId = (group: number, pkg: number) => `license-${group}-${pkg}`;
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
const groupName = (g: LicenseGroup) => (g.packages.length === 1 ? g.packages[0].name : g.license);
const HEADER_HEIGHT = 40;
// DialogContent's padding: sticky offsets are measured inside it.
const CONTENT_PADDING = 16;
const scrollMarginTop = { xs: 8, md: HEADER_HEIGHT + 16 };
// A row can be taller than the window, so its name and license text stay in view.
const stickyCellSx = {
  position: { md: 'sticky' },
  top: HEADER_HEIGHT - CONTENT_PADDING + 8,
  alignSelf: 'start',
} as const;

function indexOf(groups: LicenseGroup[]) {
  const all = groups.flatMap((g, gi) =>
    g.packages.map((p, pi) => ({ name: p.name, version: p.version, id: packageId(gi, pi) }))
  );
  const counts = new Map<string, number>();
  for (const p of all) counts.set(p.name, (counts.get(p.name) ?? 0) + 1);
  return all
    .map(p => ({ label: counts.get(p.name)! > 1 ? `${p.name} ${p.version}` : p.name, id: p.id }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

const rowSx = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', md: '180px minmax(0, 1fr) minmax(0, 1.6fr)' },
  columnGap: 2,
  rowGap: 1,
  py: 2,
  borderTop: 1,
  borderColor: 'divider',
} as const;

const monoSx = {
  m: 0,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  fontFamily: 'monospace',
  fontSize: '0.75rem',
} as const;

const LicensesDialog: React.FC<LicensesDialogProps> = ({ open, onClose }) => {
  const { sendEventToMainProcess } = useIpc();
  const [groups, setGroups] = React.useState<LicenseGroup[] | null>(null);
  const index = React.useMemo(() => (groups ? indexOf(groups) : []), [groups]);

  React.useEffect(() => {
    if (!open || groups) return;
    // About 200 KB of text, so it loads on first open rather than with the app.
    void import('../../generated/third-party-licenses.json').then(m => setGroups(m.default));
  }, [open, groups]);

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title="Open source licenses"
      maxWidth="lg"
      actions={
        <>
          <Button onClick={() => scrollTo('licenses-top')}>Back to top</Button>
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      <Typography id="licenses-top" variant="body2" color="text.secondary" sx={{ pb: 1 }}>
        XeroTunes is copyright © 2021–{new Date().getFullYear()} Saurabh Tanwar. It&apos;s free
        software: you can share and change it under the GNU GPL v3, shown below, and it comes with
        no warranty. Its source code is on{' '}
        <Link
          component="button"
          variant="body2"
          sx={{ verticalAlign: 'baseline' }}
          onClick={() => sendEventToMainProcess('open-external', { url: REPO_URL })}
        >
          GitHub
        </Link>
        . It&apos;s built with the open source projects below, and we&apos;re grateful to everyone
        who made them. In the table, projects that share a license are listed together, each
        with its own copyright notice.
      </Typography>

      <Box component="ul" sx={{ columnWidth: 240, columnGap: 3, m: 0, mb: 3, p: 0, listStyle: 'none' }}>
        {index.map(entry => (
          <Box component="li" key={entry.id} sx={{ breakInside: 'avoid' }}>
            <Link
              component="button"
              variant="body2"
              onClick={() => scrollTo(entry.id)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                width: '100%',
                minHeight: 44,
                textAlign: 'left',
                overflowWrap: 'anywhere',
              }}
            >
              {entry.label}
            </Link>
          </Box>
        ))}
      </Box>

      <Box
        sx={{
          ...rowSx,
          display: { xs: 'none', md: 'grid' },
          bgcolor: theme => theme.palette.surfaces.listHeader,
          position: 'sticky',
          top: -CONTENT_PADDING,
          zIndex: 1,
          height: HEADER_HEIGHT,
          alignItems: 'center',
          borderTop: 0,
          py: 0,
          px: 1,
        }}
      >
        {['Name', 'Applies to', 'License'].map(label => (
          <Typography key={label} variant="subtitle2">
            {label}
          </Typography>
        ))}
      </Box>
      {groups?.map((group, i) => (
        <Box
          component="section"
          key={sectionId(i)}
          id={sectionId(i)}
          sx={{ ...rowSx, px: { md: 1 }, scrollMarginTop }}
        >
          <Typography
            variant="subtitle1"
            sx={{ ...stickyCellSx, fontWeight: 600, overflowWrap: 'anywhere' }}
          >
            {groupName(group)}
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {group.packages.map((p, pi) => (
              <Typography
                key={`${p.name}@${p.version}`}
                id={packageId(i, pi)}
                component="li"
                variant="body2"
                sx={{ overflowWrap: 'anywhere', pb: 0.5, scrollMarginTop }}
              >
                {p.name} {p.version}
                {p.license !== group.license && ` · ${p.license}`}
                {p.notices.map(notice => (
                  <Typography key={notice} variant="caption" color="text.secondary" display="block">
                    {notice}
                  </Typography>
                ))}
              </Typography>
            ))}
          </Box>
          <Box component="pre" sx={{ ...monoSx, ...stickyCellSx, color: 'text.secondary' }}>
            {group.text || `These packages have no license file. They are licensed ${group.license}.`}
          </Box>
        </Box>
      ))}
    </AppDialog>
  );
};

export default LicensesDialog;
