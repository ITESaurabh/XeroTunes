/** Self-check: run with `node scripts/thirdPartyLicenses.check.ts`. */
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { collectLicenses, groupLicenses } from './thirdPartyLicenses.ts';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'xt-licenses-'));
const pkg = (dir: string, json: object, files: Record<string, string> = {}) => {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(json));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
};
const nm = (...parts: string[]) => path.join(root, 'node_modules', ...parts);

pkg(
  root,
  {
    name: 'app',
    productName: 'App',
    version: '1.0.0',
    license: 'GPL-3.0',
    dependencies: { alpha: '1', beta: '1' },
    optionalDependencies: { gone: '1' },
    devDependencies: { typescript: '5' },
  },
  { LICENSE: 'GPL text' }
);
pkg(nm('alpha'), { name: 'alpha', version: '1.0.0', license: 'MIT', dependencies: { shared: '2' } }, {
  LICENSE: 'alpha MIT',
  NOTICE: 'alpha notice',
});
pkg(nm('alpha', 'node_modules', 'shared'), { name: 'shared', version: '2.0.0', license: 'ISC' });
fs.mkdirSync(nm('alpha', 'licenses'));
pkg(nm('beta'), {
  name: 'beta',
  version: '1.0.0',
  license: { type: 'BSD-3-Clause' },
  dependencies: { shared: '1', 'sharp-bin': '1' },
  optionalDependencies: { 'other-platform': '1' },
});
pkg(nm('shared'), { name: 'shared', version: '1.0.0', license: 'MIT', dependencies: { alpha: '1' } });
pkg(nm('sharp-bin'), { name: 'sharp-bin', version: '0.3.0', license: 'Apache-2.0' }, {
  'versions.json': JSON.stringify({ vips: '8.18.7' }),
});
pkg(nm('@iconify', 'react'), { name: '@iconify/react', version: '5.0.0', license: 'MIT' });
pkg(nm('electron'), { name: 'electron', version: '40.0.0', license: 'MIT', dependencies: { 'extract-zip': '2' } });
pkg(nm('extract-zip'), { name: 'extract-zip', version: '2.0.0', license: 'BSD-2-Clause' });
pkg(nm('typescript'), { name: 'typescript', version: '5.0.0', license: 'Apache-2.0' });

const entries = collectLicenses(root, 'LGPL text\n');
const ids = entries.map(e => `${e.name}@${e.version}`);
const byId = (id: string) => entries[ids.indexOf(id)];

assert.equal(ids[0], 'App@1.0.0', 'the app comes first, under its product name');
assert.equal(entries[0].text, 'GPL text');
assert.deepEqual(
  ids.slice(1),
  [
    '@iconify/react@5.0.0',
    'alpha@1.0.0',
    'beta@1.0.0',
    'electron@40.0.0',
    'libvips@8.18.7',
    'shared@1.0.0',
    'shared@2.0.0',
    'sharp-bin@0.3.0',
  ],
  'nested copies are separate entries; missing optionals, devDependencies and the cycle back to alpha add nothing'
);
assert.ok(!ids.includes('extract-zip@2.0.0'), "Electron's download-time dependencies don't ship");
assert.equal(byId('alpha@1.0.0').text, 'alpha MIT\n\nalpha notice', 'LICENSE and NOTICE both kept');
assert.equal(byId('beta@1.0.0').license, 'BSD-3-Clause', 'old object-style license field');
assert.equal(byId('shared@2.0.0').text, '', 'a package with no license file still gets listed');
const vips = byId('libvips@8.18.7');
assert.equal(vips.license, 'LGPL-3.0-or-later');
assert.ok(vips.text.startsWith('Ships inside sharp-bin'));
assert.ok(vips.text.endsWith('LGPL text'));
assert.ok(
  vips.text.includes('https://github.com/libvips/libvips/tree/v8.18.7'),
  'the LGPL needs a way to get the source of the shipped version'
);

fs.rmSync(root, { recursive: true, force: true });

const mit = (title: string, owner: string, wrap: string) =>
  `${title}\n\nCopyright (c) ${owner}\n\nPermission is hereby granted,${wrap}free of charge.`;
const groups = groupLicenses([
  { name: 'a', version: '1', license: 'MIT', text: mit('MIT License', '2020 Ann', ' ') },
  { name: 'b', version: '2', license: 'MIT', text: mit('The MIT License (MIT)', 'Bob Ltd', '\n') },
  { name: 'c', version: '3', license: '(MIT OR Apache-2.0)', text: mit('MIT License', '2019 Cy', ' ') },
  { name: 'i', version: '9', license: 'MIT', text: mit('MIT License', 'Ivy <ivy@example.com>', ' ') },
  {
    name: 'j',
    version: '10',
    license: 'MIT',
    text: [
      'MIT License',
      'Copyright Jay Doe <https://example.com/>',
      'Portions Copyright (Old) (c) 2015 Kay',
      'Permission is hereby granted, free of charge.',
      'IN NO EVENT SHALL THE AUTHORS OR',
      'COPYRIGHT HOLDERS BE LIABLE.',
    ].join('\n'),
  },
  {
    name: 'd',
    version: '4',
    license: 'BSD-3-Clause',
    text: 'Copyright 2018 Dee\n\nRedistributions must retain the above\ncopyright notice, this list.',
  },
  { name: 'e', version: '5', license: 'MIT', text: '' },
  { name: 'f', version: '6', license: 'MIT', text: '' },
  {
    name: 'g',
    version: '7',
    license: 'Apache-2.0',
    text: [
      'Apache License',
      '      (c) You must retain, in the Source form of any Derivative Works',
      '   Copyright [yyyy] [name of copyright owner]',
    ].join('\n'),
  },
  {
    name: 'h',
    version: '8',
    license: 'GPL-3.0',
    text: [
      'GNU GPL',
      ' Copyright (C) 2007 Free Software Foundation, Inc.',
      'Preamble.',
      '    Copyright (C) <year>  <name of author>',
    ].join('\n'),
  },
]);
assert.deepEqual(
  groups.map(g => g.packages.map(p => p.name).join('')),
  ['abci', 'j', 'd', 'ef', 'g', 'h'],
  'titles, wrapping and owners differ, the text is the same'
);
assert.equal(groups[0].license, 'MIT', 'the label is the most common license in the group');
assert.ok(!groups[0].text.includes('Copyright'), 'notices leave the shared text');
assert.deepEqual(groups[0].packages.map(p => p.notices), [
  ['Copyright (c) 2020 Ann'],
  ['Copyright (c) Bob Ltd'],
  ['Copyright (c) 2019 Cy'],
  ['Copyright (c) Ivy <ivy@example.com>'],
]);
assert.deepEqual(
  groups[1].packages[0].notices,
  ['Copyright Jay Doe <https://example.com/>', 'Portions Copyright (Old) (c) 2015 Kay'],
  'a name with no year or (c), and a Portions line'
);
assert.ok(groups[1].text.includes('COPYRIGHT HOLDERS BE LIABLE'), "MIT's wrapped capitals stay");
assert.deepEqual(groups[2].packages[0].notices, ['Copyright 2018 Dee']);
assert.ok(groups[2].text.includes('copyright notice, this list'), "BSD's wrapped line stays");
assert.deepEqual(groups[4].packages[0].notices, [], "Apache's clause (c) and template aren't notices");
assert.ok(groups[4].text.includes('(c) You must retain'));
assert.deepEqual(groups[5].packages[0].notices, [], "the GPL's FSF line and template aren't notices");
assert.ok(groups[5].text.includes('Free Software Foundation'));
console.log('thirdPartyLicenses.check: ok');
