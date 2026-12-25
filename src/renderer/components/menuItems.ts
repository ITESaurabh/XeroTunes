import { IconifyIcon } from '@iconify/react';
import musicNoteIcon from '@iconify/icons-fluent/music-note-2-24-regular';
import musicNoteActiveIcon from '@iconify/icons-fluent/music-note-2-24-filled';
import FavIcon from '@iconify/icons-fluent/heart-24-regular';
import FavActiveIcon from '@iconify/icons-fluent/heart-24-filled';
import playlistIcon from '@iconify/icons-fluent/navigation-play-20-regular';
import playlistActiveIcon from '@iconify/icons-fluent/navigation-play-20-filled';
import streamIcon from '@iconify/icons-fluent/live-24-regular';
import streamActiveIcon from '@iconify/icons-fluent/live-24-filled';
import albumIcon from '@iconify/icons-fluent/cd-16-regular';
import albumActiveIcon from '@iconify/icons-fluent/cd-16-filled';
import artistIcon from '@iconify/icons-fluent/mic-24-regular';
import artistActiveIcon from '@iconify/icons-fluent/mic-24-filled';
import albumArtistIcon from '@iconify/icons-fluent/book-open-microphone-24-regular';
import albumArtistActiveIcon from '@iconify/icons-fluent/book-open-microphone-24-filled';
import foldersIcon from '@iconify/icons-fluent/folder-24-regular';
import foldersActiveIcon from '@iconify/icons-fluent/folder-24-filled';
import foldersHierarchyIcon from '@iconify/icons-fluent/document-folder-24-regular';
import foldersHierarchyActiveIcon from '@iconify/icons-fluent/document-folder-24-filled';
import genresIcon from '@iconify/icons-fluent/guitar-24-regular';
import genresActiveIcon from '@iconify/icons-fluent/guitar-24-filled';
import yearsIcon from '@iconify/icons-fluent/timer-24-regular';
import yearsActiveIcon from '@iconify/icons-fluent/timer-24-filled';
import recentIcon from '@iconify/icons-fluent/add-circle-24-regular';
import recentActiveIcon from '@iconify/icons-fluent/add-circle-24-filled';
import vinylIcon from '@iconify/icons-fluent/record-24-regular';
import vinylActiveIcon from '@iconify/icons-fluent/record-24-filled';
import qualityIcon from '@iconify/icons-fluent/pulse-24-regular';
import qualityActiveIcon from '@iconify/icons-fluent/pulse-24-filled';
import tagIcon from '@iconify/icons-fluent/tag-24-regular';
import mostPlayedIcon from '@iconify/icons-fluent/arrow-trending-24-regular';
import mostPlayedActiveIcon from '@iconify/icons-fluent/arrow-trending-24-filled';
import recentlyPlayedIcon from '@iconify/icons-fluent/clock-24-regular';
import recentlyPlayedActiveIcon from '@iconify/icons-fluent/clock-24-filled';
import neverPlayedIcon from '@iconify/icons-fluent/music-note-off-1-24-regular';
import neverPlayedActiveIcon from '@iconify/icons-fluent/music-note-off-1-24-filled';
import historyIcon from '@iconify/icons-fluent/history-24-regular';
import historyActiveIcon from '@iconify/icons-fluent/history-24-filled';
import { ipcRenderer } from 'electron';
import type { LibraryStats } from '../utils/store';
import { DIVIDER_PREFIX } from '../utils/leftMenu';

export interface MenuItem {
  /** Saved in settings.leftMenu, so it must never change. */
  id: string;
  title: string;
  /** Without one, the item opens a window through onOpen and is never selected. */
  href?: string;
  onOpen?: () => void;
  icon: IconifyIcon | string;
  iconActive: IconifyIcon | string;
  statKey?: keyof LibraryStats;
}

const items: MenuItem[] = [
  {
    id: 'songs',
    title: 'All Songs',
    href: '/main_window',
    icon: musicNoteIcon,
    iconActive: musicNoteActiveIcon,
    statKey: 'songs',
  },
  {
    id: 'favourites',
    title: 'Favourites',
    href: '/main_window/favourites',
    icon: FavIcon,
    iconActive: FavActiveIcon,
    statKey: 'favourites',
  },
  {
    id: 'playlists',
    title: 'Playlists',
    href: '/main_window/playlists',
    icon: playlistIcon,
    iconActive: playlistActiveIcon,
    statKey: 'playlists',
  },
  {
    id: 'streams',
    title: 'Streams',
    href: '/main_window/streams',
    icon: streamIcon,
    iconActive: streamActiveIcon,
    statKey: 'streams',
  },
  {
    id: 'recently-added',
    title: 'Recently Added',
    href: '/main_window/recently-added',
    icon: recentIcon,
    iconActive: recentActiveIcon,
    statKey: 'recentlyAdded',
  },
  {
    id: 'most-played',
    title: 'Most Played',
    href: '/main_window/most-played',
    icon: mostPlayedIcon,
    iconActive: mostPlayedActiveIcon,
    statKey: 'mostPlayed',
  },
  {
    id: 'recently-played',
    title: 'Recently Played',
    href: '/main_window/recently-played',
    icon: recentlyPlayedIcon,
    iconActive: recentlyPlayedActiveIcon,
    statKey: 'recentlyPlayed',
  },
  {
    id: 'never-played',
    title: 'Never Played',
    href: '/main_window/never-played',
    icon: neverPlayedIcon,
    iconActive: neverPlayedActiveIcon,
    statKey: 'neverPlayed',
  },
  {
    id: 'history',
    title: 'Playback History',
    href: '/main_window/history',
    icon: historyIcon,
    iconActive: historyActiveIcon,
    statKey: 'history',
  },
  {
    id: 'albums',
    title: 'Albums',
    href: '/main_window/albums',
    icon: albumIcon,
    iconActive: albumActiveIcon,
    statKey: 'albums',
  },
  {
    id: 'artists',
    title: 'Artists',
    href: '/main_window/artists',
    icon: artistIcon,
    iconActive: artistActiveIcon,
    statKey: 'artists',
  },
  {
    id: 'album-artists',
    title: 'Album Artists',
    href: '/main_window/album-artists',
    icon: albumArtistIcon,
    iconActive: albumArtistActiveIcon,
    statKey: 'albumArtists',
  },
  {
    id: 'folders',
    title: 'Folders',
    href: '/main_window/folders',
    icon: foldersIcon,
    iconActive: foldersActiveIcon,
    statKey: 'folders',
  },
  {
    id: 'folder-hierarchy',
    title: 'Folder Hierarchy',
    href: '/main_window/folder-hierarchy',
    icon: foldersHierarchyIcon,
    iconActive: foldersHierarchyActiveIcon,
    statKey: 'rootFolders',
  },
  {
    id: 'genres',
    title: 'Genres',
    href: '/main_window/genres',
    icon: genresIcon,
    iconActive: genresActiveIcon,
    statKey: 'genres',
  },
  {
    id: 'years',
    title: 'Years',
    href: '/main_window/years',
    icon: yearsIcon,
    iconActive: yearsActiveIcon,
    statKey: 'years',
  },
  {
    id: 'vinyl',
    title: 'Vinyl Mode',
    href: '/main_window/vinyl',
    icon: vinylIcon,
    iconActive: vinylActiveIcon,
  },
  {
    id: 'quality',
    title: 'Quality Checker',
    href: '/main_window/quality',
    icon: qualityIcon,
    iconActive: qualityActiveIcon,
  },
  {
    id: 'tag-manager',
    title: 'Tag Manager',
    onOpen: () => ipcRenderer.send('open-tag-manager'),
    icon: tagIcon,
    iconActive: tagIcon,
  },
];

export const MENU_ITEMS: ReadonlyMap<string, MenuItem> = new Map(items.map(i => [i.id, i]));

export const DEFAULT_MENU_ORDER: readonly string[] = [
  'songs',
  'favourites',
  'playlists',
  'streams',
  'recently-added',
  'most-played',
  'recently-played',
  'never-played',
  'history',
  `${DIVIDER_PREFIX}1`,
  'albums',
  'artists',
  'album-artists',
  `${DIVIDER_PREFIX}2`,
  'folders',
  'folder-hierarchy',
  'genres',
  'years',
  `${DIVIDER_PREFIX}3`,
  'vinyl',
  'quality',
  'tag-manager',
];
