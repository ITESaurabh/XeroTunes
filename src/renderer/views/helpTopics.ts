import { DISCORD_URL, REPO_URL, SITE_URL } from '../../config/constants';
import { IS_MAC, type ShortcutKeys } from '../utils/useKeyboardShortcuts';

export interface KeyRow {
  keys: ShortcutKeys[];
  does: string;
}

/** A paragraph, with `**text**` marking a name shown in the app, or a block. */
export type HelpBlock =
  | string
  | { h: string }
  | { list: string[] }
  | { code: string }
  | { keys: KeyRow[] }
  | { links: { label: string; url: string }[] };

export interface HelpTopic {
  id: string;
  title: string;
  body: HelpBlock[];
}

// Ctrl shortcuts also take Cmd, and the macOS menu takes only Cmd.
const MOD = IS_MAC ? '⌘' : 'Ctrl';

const key = (k: string, mods: Omit<ShortcutKeys, 'key'> = {}): ShortcutKeys => ({
  key: k,
  ...mods,
});
const ctrl = (k: string) => key(k, { ctrl: true });

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'start',
    title: 'Getting started',
    body: [
      'XeroTunes plays music from folders on your computer and from media servers. Songs from every source appear together in one library.',
      { h: 'Add a music folder' },
      `Open **Settings → Music Sources** and choose **Add Folder**, or press ${MOD}+O. XeroTunes reads every song in the folder and its subfolders.`,
      { h: 'Add a media server' },
      'Choose **Add External** in **Settings → Music Sources** and pick the kind of server. Servers and casting lists the ones XeroTunes supports.',
      { h: 'Keep the library up to date' },
      {
        list: [
          '**Rescan Media** checks your music folders for new, changed and removed songs.',
          "**Full Rescan** rebuilds the whole library from scratch, reading every file again. Use it when Rescan Media misses an edit: some taggers keep the file's modified date when they save, which hides the change.",
          '**Watch music folders** rescans on its own when something in a folder changes. It uses some processor time while it watches.',
        ],
      },
      IS_MAC
        ? 'All three are on the **Settings** page. Rescan Media and Full Rescan are also in the **File** menu.'
        : 'All three are on the **Settings** page.',
    ],
  },
  {
    id: 'playing',
    title: 'Playing music',
    body: [
      'Click a song to play it. The player bar along the bottom has the playback controls, the volume, shuffle, repeat, the lyrics button and the **More** menu (⋯).',
      {
        list: [
          '**Shuffle** opens a menu with Shuffle, Shuffle off and Smart Shuffle. Smart Shuffle needs Smart Recommendations turned on.',
          '**Repeat** steps through repeat all, repeat one and off.',
          'The heart adds the song to **Favourites**. On a stream it bookmarks the stream instead.',
          '**Hide player bar**, the last button, hides the bar. Press B to bring it back.',
        ],
      },
      { h: 'The queue' },
      'Right-click any song and choose **Play next** or **Add to queue**. The queue button in the player bar opens the queue, and so does Q.',
      { h: 'The More menu' },
      'The ⋯ button in the player bar holds **Equalizer**, **Tempo**, **Sleep timer**, **Private mode**, **Audio output**, **Cast to device**, **Edit tags**, **Properties** and **Copy info as**.',
      { h: 'Sleep timer' },
      '**More → Sleep timer** stops the music after the number of minutes you set. When time runs out it pauses or closes XeroTunes, and where your system allows it, it can also put the computer to sleep, sign out or shut down.',
      { h: 'Vinyl Mode' },
      '**Vinyl Mode** in the left menu plays the song on a turntable, with the library out of sight. To open XeroTunes on the turntable, turn on **Settings → Display → Start in Vinyl Mode**.',
      { h: 'Mini player' },
      'Open a song file with XeroTunes from your file manager while XeroTunes is closed, and it plays in a small mini player instead of the full window.',
      { h: 'Now Playing overlay' },
      '**Settings → Notifications → Now Playing Overlay** shows the current song above other apps.',
    ],
  },
  {
    id: 'browse',
    title: 'Browsing and search',
    body: [
      'The left menu holds **All Songs**, **Favourites**, **Playlists**, **Streams**, **Recently Added**, **Albums**, **Artists**, **Album Artists**, **Folders**, **Folder Hierarchy**, **Genres** and **Years**, plus **Vinyl Mode**, the **Quality Checker** and the **Tag Manager**.',
      `**Most Played**, **Recently Played**, **Never Played** and **Playback History** start hidden. Show them, hide others or change the order in **Settings → Display → Left menu customization**. ${MOD}+1 to ${MOD}+9 open the first nine items in the order the menu shows them.`,
      { h: 'Search' },
      `Press ${MOD}+K or ${MOD}+F to search the whole library.`,
      { h: 'The song menu' },
      'Right-click a song to play it next, add it to the queue, a playlist or Favourites, go to its album or artist, edit its tags, open it in Tag Manager, show the file in your file manager, or see its quality report and properties.',
      { h: 'Selecting several songs' },
      "Click the checkbox at the start of a row to select the song. Hold Shift and click another row's checkbox to select every song in between. A bar appears with actions for all of them.",
      { h: 'Songs with several artists' },
      'A tag such as "Artist A feat. Artist B" is split so each artist gets a page of their own. **Settings → Artist Name Handling** sets which separators split a name and which names stay whole, such as AC/DC.',
    ],
  },
  {
    id: 'playlists',
    title: 'Playlists and streams',
    body: [
      { h: 'Playlists' },
      "Make a playlist on the **Playlists** page, then add songs with **Add to playlist** in any song's right-click menu.",
      "**Import** on the Playlists page reads M3U, PLS and XSPF files. A playlist's own page exports it.",
      { h: 'Streams' },
      'Streams are internet radio stations and other live audio links. Use **Add Stream** on the **Streams** page and paste the stream URL.',
      'Streams you have played stay in the list for as long as **Settings → Streams → Keep recently played for** says. Bookmark a stream with the heart button or F to keep it for good.',
    ],
  },
  {
    id: 'sound',
    title: 'Sound',
    body: [
      { h: 'Equalizer' },
      '**More → Equalizer** has 10 bands, presets such as Bass boost, Vocal and Rock, and a preamp.',
      { h: 'Tempo' },
      '**More → Tempo** speeds songs up or slows them down without changing the pitch.',
      { h: 'Output device' },
      '**More → Audio output** picks the speakers or headphones. **Settings → Playback** can remember a volume for each device and pause the music when the output changes, for example when you unplug headphones.',
      { h: 'ReplayGain' },
      "**Settings → Playback → ReplayGain** plays songs at one loudness, using ReplayGain tags or the Quality Checker's measurements. **Track** levels every song; **Album** keeps the differences between songs on the same album. **Target loudness** sets the level, and the preamp sets it for songs with no ReplayGain information. It works on local files only, and not with Ambion surround.",
      { h: 'Crossfade and fades' },
      '**Settings → Playback → Crossfade and fades** blends one song into the next, with separate settings for songs that change on their own and songs you skip to. It can also fade the sound when you play, pause or seek.',
      { h: 'XT Ambion surround (beta)' },
      'Ambion adds a spare speaker behind you to the two in front, at least three in all, and plays a simulated room sound through it. Turn on **Ambion** in **Settings → Playback**, then choose **Set up** beside it. **Ambion mixer** in the player bar then sets the level of each speaker. Ambion is still in development.',
    ],
  },
  {
    id: 'lyrics',
    title: 'Lyrics',
    body: [
      'Press L or the lyrics button in the player bar to show the words. XeroTunes finds them in:',
      {
        list: [
          'an .lrc file with the same name, next to the song',
          "the song's own tags (embedded lyrics)",
          'your media server, for server songs',
          "LRCLIB, when **Online lyrics** is on in **Settings → Online Lookups**. It sends the song's title, artist, album and length.",
        ],
      },
      'When more than one source has lyrics for a song, the source chip in the lyrics panel switches between them.',
      { h: 'Lyric Studio' },
      'Lyric Studio writes lyrics and syncs them to the song. Right-click a song in your local library, choose **Edit tags**, then **Lyrics Studio**.',
      {
        list: [
          `**Lyrics Editor**: type or paste the words. ${MOD}+Space plays and pauses, and ${MOD}+← and ${MOD}+→ skip 5 seconds.`,
          '**Sync Studio**: play the song and press ↓ as each line starts. ↑ goes back a line and rewinds to it. Space plays and pauses.',
          '**Save** writes the lyrics to an .lrc file next to the song, or embeds them in the file.',
        ],
      },
    ],
  },
  {
    id: 'tags',
    title: 'Tags and file tools',
    body: [
      { h: 'Edit tags' },
      'Right-click a song and choose **Edit tags** to change its title, artist, album, cover and other details. The changes are written into the file.',
      { h: 'Tag Manager' },
      'Tag Manager fixes the tags of many files at once, in a window of its own. Open it from the left menu, or right-click songs and choose **Open in Tag Manager**. It works in two steps:',
      {
        list: [
          '**Match and edit**: look the songs up on MusicBrainz, by their tags first and then by sound, and change any value it suggests. You can play a file to check it.',
          '**Review and write**: check every change. Nothing is written to your files until you choose **Write tags**.',
        ],
      },
      '**Settings → Online Lookups** turns MusicBrainz tags, covers from the Cover Art Archive and identifying songs by sound on or off.',
      { h: 'Quality Checker' },
      'The **Quality Checker** in the left menu analyses your files to show what they really hold. A FLAC made from an MP3, for example, shows up as lossy. It also finds clipping, songs that are cut short and stretches of silence. For one song, right-click it and choose **Quality report**.',
      { h: 'Duplicate tracks' },
      '**Settings → Duplicate tracks** finds identical copies and the same song ripped twice, and lets you drop the extra copies.',
    ],
  },
  {
    id: 'servers',
    title: 'Servers and casting',
    body: [
      { h: 'Media servers' },
      'XeroTunes connects to Jellyfin, Emby, Plex, Subsonic API servers such as Navidrome, UPnP / DLNA, Nextcloud and WebDAV. Add one with **Settings → Music Sources → Add External**; the dialog links to a setup guide for each kind.',
      'For WebDAV and Nextcloud, **Track details** sets when XeroTunes opens the files to read their tags: while syncing (slowest, complete when done), when a track plays, or never (names come from the folders).',
      'Server sign-ins are saved on this computer. **Settings → Privacy & Security → Encrypt saved sign-ins** encrypts them with a key from your system keychain.',
      { h: 'Casting' },
      '**More → Cast to device** plays the music on a Chromecast or Google speaker on your network. Choose **Stop casting** in the same menu to bring it back.',
    ],
  },
  {
    id: 'sharing',
    title: 'Scrobbling and Discord',
    body: [
      { h: 'Scrobbling' },
      '**Settings → Scrobbling** sends the songs you play to Last.fm, Libre.fm, ListenBrainz or your own GNU FM server. Connect each service you want to use.',
      { h: 'Discord' },
      'The Discord button in the player bar shows what you are playing on your Discord profile. The Discord desktop app has to be running on the same computer.',
      { h: 'Private mode' },
      '**More → Private mode** pauses scrobbling, Discord, Playback History, play counts and online lyrics until you turn it off or close XeroTunes.',
    ],
  },
  {
    id: 'smart',
    title: 'Smart Recommendations',
    body: [
      'Smart Recommendations (beta) uses a mood analysis of your songs, made on your computer, to shape what plays. Everything is in **Settings → Smart Recommendations**.',
      {
        list: [
          '**Mood Analysis** listens to your local songs and builds a mood database. Turning it on downloads about 4 MB of models from essentia.upf.edu, licensed for non-commercial use.',
          '**Multi-threaded scan** finishes the analysis sooner, but the computer can feel slow until it ends.',
          '**Include lyrics for analysis** adds the words from embedded lyrics or an .lrc file. English only.',
          '**Smart Recommendations** needs Mood Analysis. **Smart Shuffle** then builds the queue from what you play and skip.',
          '**Listening history** is what Smart Shuffle learns from. You can clear it on the same page.',
        ],
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy, backup and reset',
    body: [
      'XeroTunes works without an account or an internet connection. Only these features go online: media servers, scrobbling, Discord, online lyrics, tag and cover lookups, artist images, the Mood Analysis download and update checks.',
      { h: 'Playback History' },
      '**Settings → Privacy & Security → Playback History** keeps a list of the songs you play and skip, for the pages and features that look back at what you played. **Keep history for** sets how long it lasts.',
      { h: 'Saved sign-ins' },
      IS_MAC
        ? '**Encrypt saved sign-ins** on the same page encrypts server and scrobbling sign-ins with a key kept in your macOS Keychain. macOS may ask for your login password to allow it.'
        : '**Encrypt saved sign-ins** on the same page encrypts server and scrobbling sign-ins with a key kept in your system keychain.',
      { h: 'Backup and restore' },
      '**Settings → Backup** saves your settings, playlists, favourites, play history and more in one file. **Restore** in the same place loads a backup and restarts XeroTunes.',
      { h: 'Factory Reset' },
      '**Settings → Factory Reset** deletes the kinds of data you tick, for good, and restarts XeroTunes. Make a backup first if you may want any of it back.',
    ],
  },
  {
    id: 'keys',
    title: 'Keyboard shortcuts',
    body: [
      "The single-key shortcuts don't work while you type in a text field or while a menu or dialog is open.",
      { h: 'Playback' },
      {
        keys: [
          { keys: [key(' ')], does: 'Play or pause' },
          { keys: [key('ArrowRight', { ctrl: true })], does: 'Next song' },
          { keys: [key('ArrowLeft', { ctrl: true })], does: 'Previous song' },
          { keys: [key('ArrowRight', { shift: true })], does: 'Forward 5 seconds' },
          { keys: [key('ArrowLeft', { shift: true })], does: 'Back 5 seconds' },
          { keys: [key('0–9')], does: 'Jump to 0% to 90% of the song' },
          { keys: [key('ArrowUp', { ctrl: true })], does: 'Volume up' },
          { keys: [key('ArrowDown', { ctrl: true })], does: 'Volume down' },
          { keys: [key('m')], does: 'Mute' },
          { keys: [key('s')], does: 'Change shuffle' },
          { keys: [key('r')], does: 'Change repeat' },
          { keys: [key('f')], does: 'Favourite the song, or bookmark the stream' },
          { keys: [key('l')], does: 'Show or hide lyrics' },
          { keys: [key('q')], does: 'Open or close the queue' },
        ],
      },
      { h: 'App' },
      {
        keys: [
          { keys: [key('F1')], does: 'Open this help' },
          { keys: [ctrl('k'), ctrl('f')], does: 'Search' },
          { keys: [ctrl('1–9')], does: 'Open an item in the left menu' },
          { keys: [key('b'), ctrl('b')], does: 'Show or hide the player bar' },
          { keys: [key('ArrowLeft', { alt: true })], does: 'Back' },
          { keys: [key('ArrowRight', { alt: true })], does: 'Forward' },
          { keys: [ctrl(',')], does: 'Settings' },
          { keys: [ctrl('o')], does: 'Add a music folder' },
          { keys: [ctrl('=')], does: 'Zoom in' },
          { keys: [ctrl('-')], does: 'Zoom out' },
          { keys: [ctrl('0')], does: 'Actual size' },
          ...(IS_MAC ? [] : [{ keys: [key('F11')], does: 'Full screen' }]),
          { keys: [key('Escape')], does: 'Close a dialog' },
          { keys: [ctrl('q')], does: 'Quit XeroTunes' },
        ],
      },
      'The back and forward buttons on a mouse go back and forward too.',
      { h: 'Lyric Studio' },
      {
        keys: [
          { keys: [ctrl(' ')], does: 'Lyrics Editor: play or pause' },
          { keys: [ctrl('ArrowLeft'), ctrl('ArrowRight')], does: 'Lyrics Editor: skip 5 seconds' },
          { keys: [key(' ')], does: 'Sync Studio: play or pause' },
          { keys: [key('ArrowDown')], does: 'Sync Studio: mark this line and move on' },
          { keys: [key('ArrowUp')], does: 'Sync Studio: back a line' },
        ],
      },
    ],
  },
  {
    id: 'trouble',
    title: 'Troubleshooting',
    body: [
      { h: 'A song is skipped as "unsupported or damaged"' },
      "The file's container is damaged, most often by a cover image block that some taggers write without a type. Other players decode around the damage. XeroTunes plays through Chromium's media engine, which refuses a file whose metadata doesn't parse.",
      'Remux the file with FFmpeg. The audio is copied, not re-encoded, and the broken cover block is dropped:',
      { code: 'ffmpeg -i "broken.flac" -map 0:a -c copy "fixed.flac"' },
      'Then run **Rescan Media**. If the new file is still skipped, the audio itself is cut short or corrupt; get a fresh copy of the song.',
      { h: 'The library shows old tags or wrong lengths' },
      'Run **Rescan Media**. If the details are still old, run **Settings → Full Rescan**, which reads every file again.',
      { h: 'Text is too small or too large' },
      `${MOD}+= and ${MOD}+- zoom the window, and ${MOD}+0 sets it back. **Settings → Display → Window Scaling** sets the zoom as well.`,
      { h: 'Get help' },
      'Ask on Discord, or report a problem on GitHub. Mention your operating system and the XeroTunes version, both shown in **Settings → About**.',
      {
        links: [
          { label: 'Help & FAQ', url: `${SITE_URL}/support` },
          { label: 'Discord', url: DISCORD_URL },
          { label: 'Report a problem', url: `${REPO_URL}/issues` },
        ],
      },
    ],
  },
];
