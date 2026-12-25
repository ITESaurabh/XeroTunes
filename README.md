<p align="center">
  <img src="src/assets/logo/XeroTunesLogo@2x.png" alt="XeroTunes logo" width="128">
</p>

<h1 align="center">XeroTunes</h1>

<p align="center">
  XeroTunes is a feature rich, powerful, elegant music player for the personal music collection. Free, open source and can be used fully offline.
</p>

<p align="center">
  <a href="https://xerotunes.com"><b>Website</b></a>
  &nbsp;·&nbsp;
  <a href="https://xerotunes.com/#download"><b>Download</b></a>
  &nbsp;·&nbsp;
  <a href="https://xerotunes.com/support">Help &amp; FAQ</a>
  &nbsp;·&nbsp;
  <a href="https://discord.gg/DaKyJ3q9rF">Discord</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/ITESaurabh/XeroTunes/issues">Report a problem</a>
</p>


## Why XeroTunes

### 📃 Lyric Studio
A professional grade interface for Add/Edit & Sync song lyric right from the app! you can even export it into an .LRC file.  

### 🔬 Quality Checker
See what your music files really are from the inside. A dedicated tool to find fake (low quality) FLACs, MP3s and all other formats. also find track issues like clipping, songs cut short or silence in the track.

### 🎮 Discord Presence
Now you can show your Friends what you're playing, just like Spotify, but for music you own!

### 🔊 XT Ambion surround <sup>beta</sup>
Get decent surround sound without wasting money. by putting your extra speaker to work!

### 💿 Vinyl Mode
Your personal Zen mode so nothing comes b/w you and your music experince (not even XeroTunes itself lol). Simulates a vinly player as faithfully as possible. 

### 💻 Fully Cross-Platform
The same look and behaviour on every Operating system. So you can feel at home everytime. we love them all equally!.

### 📚 Everything in one place
You can easily use your local music collection or your Remote servers like (Jellyfin, Plex, UPnP and so many more.) or even all of them at once!

## Also included

- **Private**: no account and no tracking. On its own, the app only checks GitHub for updates and looks up artist images by name on TheAudioDB, which you can turn off in *Settings → Online Lookups*. Scrobbling, Discord, online lyrics and tag lookups stay off until you turn them on
- **Plays** MP3, FLAC, WAV, OGG, Opus, M4A/AAC and WebM
- **Browse** by album, artist, genre, year or folder, and search everything
- **Playlists** and favourites, with M3U, PLS and XSPF import and export
- **Servers**: Jellyfin, Emby, Plex, Subsonic/Navidrome, Nextcloud, WebDAV, UPnP/DLNA
- **Lyrics** from a `.lrc` file, the song itself, or your server
- **Tag editor** for titles, artists, albums and cover art
- **Duplicate finder** for identical copies, and for the same song ripped twice
- **Cast** to Chromecast and Google speakers
- **Scrobbling** to Last.fm, Libre.fm and ListenBrainz
- **Equalizer**: 10 bands, with presets like Bass boost, Vocal and Rock
- **Tempo**: speed songs up or slow them down without changing the pitch
- **Themes**: light, dark, or make your own
- **Mini player**: with the app closed, open a song with XeroTunes from your file manager

## Download and install

**[Download XeroTunes from the website](https://xerotunes.com/#download).** It
offers the right file for your computer and lists the
[system requirements](https://xerotunes.com/support#requirements): Windows 10,
macOS 12, or 64-bit Linux from Ubuntu 20.04, Debian 10 or Fedora 29 onwards.

XeroTunes isn't code-signed yet, so you'll see a warning the first time you
open it:

- **Windows:** click **More info**, then **Run anyway**.
- **macOS:** follow the
  [step-by-step guide](https://xerotunes.com/blog/macos-first-launch).

### Stable

Prefer GitHub? Pick a file from the
[latest release](https://github.com/ITESaurabh/XeroTunes/releases/latest):

| Your computer | File |
|---|---|
| Windows | `Setup.exe`, or the `win32` `.zip` to run it without installing |
| Mac with Apple chip (M1 or newer) | the `.dmg` without `intel` in its name |
| Mac with Intel chip | the `.dmg` ending in `-intel.dmg` |
| Ubuntu, Debian, Linux Mint, Pop!_OS | `.deb` |
| Fedora, openSUSE, RHEL | `.rpm` |
| Other Linux | the `linux` `.zip` |

<details>
<summary>Install from the terminal on Linux</summary>

Installing this way, or from the `.deb` or `.rpm`, adds the XeroTunes package
repository, so new versions arrive with your system updates. On openSUSE,
download the new `.rpm` to update.

**Ubuntu, Debian, Linux Mint, Pop!_OS**

```sh
sudo apt update && sudo apt install -y curl
sudo curl -fsSLo /usr/share/keyrings/xerotunes.asc https://xerotunes.com/linux/key.asc
printf '%s\n' 'Types: deb' 'URIs: https://xerotunes.com/apt/stable/' 'Suites: ./' \
  'Signed-By: /usr/share/keyrings/xerotunes.asc' | sudo tee /etc/apt/sources.list.d/xerotunes.sources > /dev/null
sudo apt update && sudo apt install -y xerotunes
```

**Fedora, RHEL**

```sh
printf '%s\n' '[xerotunes]' 'name=XeroTunes' 'baseurl=https://xerotunes.com/rpm/stable/' 'skip_if_unavailable=1' \
  'gpgcheck=1' 'repo_gpgcheck=1' 'gpgkey=https://xerotunes.com/linux/key.asc' | sudo tee /etc/yum.repos.d/xerotunes.repo > /dev/null
sudo dnf install xerotunes
```

dnf asks to import the XeroTunes key, twice; answer `y` both times.
</details>

### Beta

<details>
<summary>Try new features early</summary>

XeroTunes Beta is a separate app with its own library, so it installs alongside
the stable version. Choose **Beta** on the
[website](https://xerotunes.com/#download), or a release marked **Pre-release**
on [GitHub](https://github.com/ITESaurabh/XeroTunes/releases).

To move from the beta to stable, use **Settings → Backup** to back up in the
beta. Then add your music in XeroTunes and restore the backup there.

**Ubuntu, Debian, Linux Mint, Pop!_OS**

```sh
sudo apt update && sudo apt install -y curl
sudo curl -fsSLo /usr/share/keyrings/xerotunes-beta.asc https://xerotunes.com/linux/key.asc
printf '%s\n' 'Types: deb' 'URIs: https://xerotunes.com/apt/beta/' 'Suites: ./' \
  'Signed-By: /usr/share/keyrings/xerotunes-beta.asc' | sudo tee /etc/apt/sources.list.d/xerotunes-beta.sources > /dev/null
sudo apt update && sudo apt install -y xerotunes-beta
```

**Fedora, RHEL**

```sh
printf '%s\n' '[xerotunes-beta]' 'name=XeroTunes Beta' 'baseurl=https://xerotunes.com/rpm/beta/' 'skip_if_unavailable=1' \
  'gpgcheck=1' 'repo_gpgcheck=1' 'gpgkey=https://xerotunes.com/linux/key.asc' | sudo tee /etc/yum.repos.d/xerotunes-beta.repo > /dev/null
sudo dnf install xerotunes-beta
```
</details>

## Help

- [Help & FAQ](https://xerotunes.com/support): install guides, system
  requirements and fixes for common problems.
- [Guides](https://xerotunes.com/blog) on the website.
- [Discord](https://discord.gg/DaKyJ3q9rF) for questions and chat.
- [Report a bug or ask for a feature](https://github.com/ITESaurabh/XeroTunes/issues).
  Mention your operating system and XeroTunes version. Both are in
  **Settings → About**.

## Support the project

XeroTunes is free and made by one developer. If it's useful to you, you can
[sponsor it on GitHub](https://github.com/sponsors/ITESaurabh) or
[donate through the website](https://xerotunes.com/#support). The money goes to
developer account fees and signing certificates first, then to development.

## Credits

Mood analysis uses the MusiCNN, mood and arousal/valence models published by the
[Music Technology Group, Universitat Pompeu Fabra](https://essentia.upf.edu/models.html),
licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).
XeroTunes does not include them. They are downloaded from essentia.upf.edu when
you turn the feature on in Settings.

## License

[GPL-3.0](LICENSE)
