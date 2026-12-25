import nodeFs, { existsSync } from 'fs';
import fs from 'fs/promises';
import path from 'path';
import type { ForgeConfig } from '@electron-forge/shared-types';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm, type MakerRpmConfigOptions } from '@electron-forge/maker-rpm';
import { MakerDMG } from '@electron-forge/maker-dmg';
import { AutoUnpackNativesPlugin } from '@electron-forge/plugin-auto-unpack-natives';
import { WebpackPlugin } from '@electron-forge/plugin-webpack';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';
import { PublisherGitHub } from '@electron-forge/publisher-github';

import { mainConfig } from './webpack.main.config';
import { rendererConfig } from './webpack.renderer.config';
import { CHANNEL, IDENTITY } from './src/config/channel';
import { OS_FLOOR } from './src/config/osFloor';
import { checkOsFloor } from './scripts/checkOsFloor';
import { shipNodeModules } from './scripts/shipNodeModules';
import { writeLicenses } from './scripts/thirdPartyLicenses';
import { writeInstallScripts } from './scripts/linux/installScripts';

const AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp4',
  'audio/aac',
  'audio/aacp',
  'audio/flac',
  'audio/x-flac',
  'audio/ogg',
  'audio/x-vorbis+ogg',
  'audio/opus',
  'audio/x-opus+ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/x-m4a',
  'audio/mp3',
  'audio/x-mpeg',
  // 'audio/aiff',
  // 'audio/x-aiff',
  'audio/webm',
  // 'audio/x-ms-wma',
];

const LINUX_SCRIPTS = path.resolve(__dirname, 'out', 'linux-scripts');

const config: ForgeConfig = {
  packagerConfig: {
    icon:
      process.platform === 'darwin'
        ? [
            './src/assets/logo/XeroTunesLogo',
            './src/assets/logo/XeroTunesLogo.icns',
            './src/assets/logo/XeroTunesLogo.icon',
          ]
        : './src/assets/logo/XeroTunesLogo',

    executableName: process.platform === 'darwin' ? IDENTITY.productName : IDENTITY.installName,
    // sharp's binary and libvips can't load from an asar; AutoUnpackNatives adds *.node.
    asar: { unpack: '**/node_modules/{sharp,@img}/**/*' },
    appCategoryType: 'public.app-category.music',
    name: IDENTITY.productName,
    appBundleId: IDENTITY.appId,
    // Loose-shipped so the AUMID registration in src/index.ts can point
    // SMTC at a real file path (asar:// paths don't render).
    extraResource: [
      './src/assets/logo/XeroTunesLogo.ico',
      './src/assets/logo/XeroTunesLogo.png',
      './src/assets/defaultAA.ico',
    ],
    // macOS kills an app that opens the mic without this; surround's mic sync does.
    extendInfo: {
      NSMicrophoneUsageDescription:
        'XT Ambion surround sync listens to your speakers to line them up.',
      NSAppleEventsUsageDescription: 'The sleep timer can sign you out or shut down your Mac when it ends.',
      LSMinimumSystemVersion: OS_FLOOR.macos,
      // Alternate: under Open With, never the default player, as on Windows.
      // Not public.audio, which also covers AIFF and WMA; Chromium can't play them.
      CFBundleDocumentTypes: [
        {
          CFBundleTypeName: 'Audio File',
          CFBundleTypeRole: 'Viewer',
          LSHandlerRank: 'Alternate',
          LSItemContentTypes: [
            'public.mp3',
            'public.mpeg-4-audio',
            'public.aac-audio',
            'com.microsoft.waveform-audio',
          ],
        },
        // .opus has no system type, .webm is a movie, and older macOS may lack the
        // Xiph types. Launch Services ignores extensions in a type with LSItemContentTypes.
        {
          CFBundleTypeName: 'Audio File',
          CFBundleTypeRole: 'Viewer',
          LSHandlerRank: 'Alternate',
          CFBundleTypeExtensions: ['flac', 'ogg', 'opus', 'webm'],
        },
      ],
    },
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel({
      // Squirrel matches install folders by prefix, so "xerotunes" would also hit "xerotunes-beta".
      name: CHANNEL === 'stable' ? 'xerotunes-stable' : IDENTITY.installName,
      iconUrl: path.resolve(__dirname, 'src/assets/logo/XeroTunesLogo.ico'),
      setupIcon: path.resolve(__dirname, 'src/assets/logo/XeroTunesLogo.ico'),
      loadingGif: './src/assets/meowding.gif',
    }),
    new MakerZIP({}, ['linux', 'win32']),
    new MakerDeb({
      options: {
        name: IDENTITY.installName,
        productName: IDENTITY.productName,
        // to match the packaged executableName; otherwise `bin` defaults to package.json "name"
        bin: IDENTITY.installName,
        section: 'sound',
        genericName: 'Music Player',
        categories: ['AudioVideo', 'Audio'],
        mimeType: AUDIO_MIME_TYPES,
        icon: './src/assets/logo/XeroTunesLogo.png',
        // Merged with the maker's default dependencies, which set no glibc minimum.
        depends: [`libc6 (>= ${OS_FLOOR.glibc})`],
        scripts: {
          postinst: path.join(LINUX_SCRIPTS, 'postinst'),
          postrm: path.join(LINUX_SCRIPTS, 'postrm'),
        },
      },
    }),
    new MakerRpm({
      options: {
        name: IDENTITY.installName,
        productName: IDENTITY.productName,
        // to match the packaged executableName; otherwise `bin` defaults to package.json "name"
        bin: IDENTITY.installName,
        genericName: 'Music Player',
        categories: ['AudioVideo', 'Audio'],
        mimeType: AUDIO_MIME_TYPES,
        icon: './src/assets/logo/XeroTunesLogo.png',
        requires: [`glibc >= ${OS_FLOOR.glibc}`],
        // Read by electron-installer-redhat, missing from MakerRpm's types.
        scripts: {
          post: path.join(LINUX_SCRIPTS, 'post'),
          postun: path.join(LINUX_SCRIPTS, 'postun'),
        },
      } as MakerRpmConfigOptions,
    }),
    new MakerDMG({
      background: './src/assets/dmg-bg/background.tiff',
      icon: './src/assets/dmg-bg/volume.icns',
      additionalDMGOptions: {
        window: {
          size: { width: 480, height: 320 },
        },
      },
      contents(opts) {
        return [
          {
            x: 45,
            y: 150,
            path: path.resolve(opts.appPath, '..', `${opts.name}.app`),
            type: 'file',
          },
          {
            x: 270,
            y: 70,
            path: '/Applications',
            type: 'link',
          },
        ];
      },
      overwrite: true,
    }),
  ],
  plugins: [
    new AutoUnpackNativesPlugin({}),
    new WebpackPlugin({
      mainConfig,
      devContentSecurityPolicy: "'unsafe-eval'",
      port: 3456,
      devServer: {
        devMiddleware: {
          // No createReadStream, so files are read whole: a stream raced webpack's rewrite
          // and cut index.js short, leaving a blank window ("Invalid or unexpected token").
          outputFileSystem: { ...nodeFs, createReadStream: undefined },
        },
      },
      renderer: {
        config: rendererConfig,
        entryPoints: [
          {
            html: './src/index.html',
            js: './src/renderer.ts',
            name: 'main_window',
          },
          {
            html: './src/mini_player.html',
            js: './src/mini_player_renderer.ts',
            name: 'mini_player',
          },
          {
            html: './src/tag_manager.html',
            js: './src/tag_manager_renderer.ts',
            name: 'tag_manager',
          },
          {
            html: './src/help.html',
            js: './src/help_renderer.ts',
            name: 'help',
          },
          {
            html: './src/overlay.html',
            js: './src/overlay_renderer.ts',
            name: 'overlay',
          },
          {
            html: './src/quality_worker.html',
            js: './src/quality_worker_renderer.ts',
            name: 'quality_worker',
          },
        ],
      },
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
  publishers: [
    new PublisherGitHub({
      repository: { owner: 'ITESaurabh', name: 'XeroTunes' },
      // Beta is the default channel, so an un-opted build is a prerelease.
      // A stable release must be built with APP_CHANNEL=stable (yarn publish:prod).
      prerelease: CHANNEL === 'beta',
      draft: false,
    }),
  ],
  hooks: {
    async generateAssets(_config, platform) {
      // Native sharp binds to Electron's system glib and segfaults (electron/electron#46323); without
      // it, sharp loads @img/sharp-wasm32. Deleted from node_modules so `yarn start` gets wasm too.
      if (platform === 'linux') {
        const img = path.join(__dirname, 'node_modules', '@img');
        for (const name of await fs.readdir(img)) {
          if (/^sharp-(libvips-)?linux/.test(name)) {
            await fs.rm(path.join(img, name), { recursive: true, force: true });
          }
        }
      }
      // After the deletion, so the list matches what ships.
      writeLicenses(__dirname, path.join(__dirname, 'src', 'generated', 'third-party-licenses.json'));
    },
    async packageAfterPrune(_config, buildPath, _electronVersion, platform, arch) {
      shipNodeModules(['sharp', 'onnxruntime-web'], __dirname, buildPath);
      // Mood analysis loads one build of the runtime (moodFile.ts); the package holds 150 MB of others.
      const ortDist = path.join(buildPath, 'node_modules', 'onnxruntime-web', 'dist');
      const ortKeep = [
        'ort.node.min.js',
        'ort-wasm-simd-threaded.mjs',
        'ort-wasm-simd-threaded.wasm',
      ];
      for (const name of await fs.readdir(ortDist)) {
        if (!ortKeep.includes(name)) await fs.rm(path.join(ortDist, name), { recursive: true });
      }
      const img = path.join(buildPath, 'node_modules', '@img');
      // yarn installs only the host's binary; a cross-arch build would ship one that can't load.
      const binary = platform === 'linux' ? 'sharp-wasm32' : `sharp-${platform}-${arch}`;
      if (!existsSync(path.join(img, binary))) {
        throw new Error(
          `@img/${binary} isn't installed; check supportedArchitectures in .yarnrc.yml.`
        );
      }
      if (platform !== 'linux') {
        await fs.rm(path.join(img, 'sharp-wasm32'), { recursive: true, force: true });
      }
    },
    // Before any installer is made, so a floor rise can't reach a release.
    async postPackage(_config, { platform, outputPaths }) {
      checkOsFloor(platform, outputPaths, OS_FLOOR);
    },
    async preMake() {
      if (process.platform === 'linux') writeInstallScripts(LINUX_SCRIPTS);
    },
    async postMake(_config, makeResults) {
      for (const result of makeResults) {
        result.artifacts = await Promise.all(
          result.artifacts.map(async artifact => {
            if (!artifact.endsWith('.dmg')) return artifact;
            const renamed = path.join(
              path.dirname(artifact),
              path
                .basename(artifact)
                .replace(/-arm64\.dmg$/, '.dmg')
                .replace(/-x64\.dmg$/, '-intel.dmg')
            );
            if (renamed !== artifact) await fs.rename(artifact, renamed);
            return renamed;
          })
        );
      }
      return makeResults;
    },
  },
};
export default config;
