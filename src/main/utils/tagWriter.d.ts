export interface TagFields {
  title?: string;
  artists?: string[];
  album?: string;
  albumArtists?: string[];
  year?: number | null;
  genres?: string[];
  disc?: number | null;
  track?: number | null;
  trackCount?: number | null;
  discCount?: number | null;
  composers?: string[];
  conductor?: string;
  publisher?: string;
  isrc?: string;
  albumArtistsSort?: string[];
  /** The recording's MBID, as Picard writes it. */
  musicBrainzTrackId?: string;
  musicBrainzReleaseId?: string;
  musicBrainzReleaseGroupId?: string;
  /** Several artists' MBIDs joined with "/". */
  musicBrainzArtistId?: string;
  musicBrainzReleaseArtistId?: string;
  musicBrainzReleaseType?: string;
  musicBrainzReleaseStatus?: string;
  musicBrainzReleaseCountry?: string;
  comment?: string;
  encodedBy?: string;
  lyrics?: string | null;
  /** Path to an image file, or null to strip the embedded art. */
  artPath?: string | null;
}

export function writeTags(filePath: string, fields: TagFields): void;
