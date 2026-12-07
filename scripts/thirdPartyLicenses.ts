/** Licenses of every package the packaged app ships, for Settings > About > Licenses. */
import fs from 'fs';
import path from 'path';
import { findPackage } from './shipNodeModules.ts';

export interface LicenseEntry {
  name: string;
  version: string;
  license: string;
  text: string;
}

// devDependencies that src imports, so webpack bundles them anyway.
const BUNDLED_DEV_DEPENDENCIES = ['@iconify/react', '@iconify/icons-fluent'];
const LICENSE_FILE = /^(licen[cs]e|copying|notice|third-party-notices)/i;
// sharp's binary packages hold libvips but only sharp's Apache license.
const LIBVIPS_NOTICES = 'https://github.com/lovell/sharp-libvips/blob/main/THIRD-PARTY-NOTICES.md';

interface PackageJson {
  name: string;
  version: string;
  productName?: string;
  license?: string | { type?: string };
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

function readPackage(dir: string): { pj: PackageJson; entry: LicenseEntry } {
  const pj: PackageJson = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const text = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(f => f.isFile() && LICENSE_FILE.test(f.name))
    .map(f => f.name)
    .sort()
    .map(f => fs.readFileSync(path.join(dir, f), 'utf8').trim())
    .join('\n\n');
  const license =
    typeof pj.license === 'string' ? pj.license : (pj.license?.type ?? 'See license text');
  return { pj, entry: { name: pj.name, version: pj.version, license, text } };
}

export function collectLicenses(projectDir: string, lgpl3Text: string): LicenseEntry[] {
  const root = readPackage(projectDir);
  const app = { ...root.entry, name: root.pj.productName ?? root.pj.name };
  const shipped = new Map<string, LicenseEntry>();
  let libvips: LicenseEntry | null = null;

  const visit = (name: string, fromDir: string): void => {
    // A missing optional dependency, like sharp's binary for another platform.
    const dir = findPackage(name, fromDir);
    if (!dir) return;
    const { pj, entry } = readPackage(dir);
    const key = `${entry.name}@${entry.version}`;
    if (shipped.has(key)) return;
    shipped.set(key, entry);
    const vips = path.join(dir, 'versions.json');
    if (!libvips && fs.existsSync(vips)) {
      const { vips: version } = JSON.parse(fs.readFileSync(vips, 'utf8'));
      if (version) {
        libvips = {
          name: 'libvips',
          version,
          license: 'LGPL-3.0-or-later',
          text: `Ships inside ${entry.name}, with the libraries listed at ${LIBVIPS_NOTICES}\nSource code: https://github.com/libvips/libvips/tree/v${version}\n\n${lgpl3Text.trim()}`,
        };
      }
    }
    for (const dep of Object.keys({ ...pj.dependencies, ...pj.optionalDependencies })) {
      visit(dep, dir);
    }
  };
  for (const name of [...Object.keys(root.pj.dependencies ?? {}), ...BUNDLED_DEV_DEPENDENCIES]) {
    visit(name, projectDir);
  }
  if (libvips) shipped.set('libvips', libvips);

  // Electron's own dependencies only download it, so they don't ship.
  const electron = findPackage('electron', projectDir);
  const entries = [...shipped.values()];
  if (electron) entries.push(readPackage(electron).entry);
  entries.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));
  return [app, ...entries];
}

export interface LicenseGroup {
  license: string;
  text: string;
  packages: { name: string; version: string; license: string; notices: string[] }[];
}

// "Copyright" with a (c), a year or a capitalised name after it, or (c)/© with a year. That
// keeps BSD's "copyright notice", MIT's "COPYRIGHT HOLDERS" and Apache's "(c) You must retain"
// in the body.
const NOTICE_LINE =
  /^\s*((Portions\s+)?Copyright\b(?=.*(\([cC]\)|©|\b(19|20)\d\d\b)|\s+[A-Z][a-z])|(\([cC]\)|©)\s*(19|20)\d\d)/;
const isNotice = (line: string) =>
  NOTICE_LINE.test(line) &&
  !/<year>|\[yyyy\]/.test(line) &&
  // The GPL family's own header names the FSF as owner of the license text, not the package.
  !/Free Software Foundation/.test(line);

/**
 * Groups packages whose license text matches apart from copyright lines and the title,
 * as Firefox's about:license does. Each package keeps its own copyright lines.
 */
export function groupLicenses(entries: LicenseEntry[]): LicenseGroup[] {
  const groups = new Map<string, LicenseGroup>();
  for (const entry of entries) {
    const lines = entry.text.split(/\r?\n/);
    const body = lines.filter(l => !isNotice(l));
    const keyLines = body.filter(l => l.trim());
    // Titles vary ("MIT License", "The MIT License (MIT)") on the same text.
    if (keyLines[0] && keyLines[0].trim().length < 40 && !/[.:]$/.test(keyLines[0].trim())) {
      keyLines.shift();
    }
    const key = entry.text
      ? keyLines.join(' ').replace(/\s+/g, ' ').trim().toLowerCase()
      : `none:${entry.license}`;
    let group = groups.get(key);
    if (!group) {
      group = { license: entry.license, text: body.join('\n').trim(), packages: [] };
      groups.set(key, group);
    }
    group.packages.push({
      name: entry.name,
      version: entry.version,
      license: entry.license,
      notices: lines.filter(isNotice).map(l => l.trim()),
    });
  }
  for (const group of groups.values()) {
    const counts = new Map<string, number>();
    for (const p of group.packages) counts.set(p.license, (counts.get(p.license) ?? 0) + 1);
    group.license = [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }
  return [...groups.values()];
}

export function writeLicenses(projectDir: string, outFile: string): void {
  const lgpl3 = fs.readFileSync(path.join(__dirname, 'licenses', 'LGPL-3.0.txt'), 'utf8');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(groupLicenses(collectLicenses(projectDir, lgpl3))));
}
