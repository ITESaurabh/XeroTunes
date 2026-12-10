import type { HeardFile, Release, ReleaseSummary, TrackHit } from '../../main/utils/tagLookup';

/** The tag editor's fields a MusicBrainz match fills; the rest stay as typed. */
export interface LookupFill {
  title: string;
  artists: string;
  album: string;
  albumArtists: string;
  year: string;
  genres: string;
  disc: string;
  track: string;
}

/** One row in the editor's lookup list: a release, and the recordings that put the song on it. */
export interface Candidate {
  key: string;
  releaseId: string;
  releaseGroupId?: string;
  recordingIds: string[];
  title: string;
  sub: string;
}

/** "2004 · Album · CD · GB" */
export function releaseLine(r: ReleaseSummary & { type?: string }): string {
  return [r.date.slice(0, 4), r.type, r.format, r.country].filter(Boolean).join(' · ');
}

/** A recording search lists the same recording once per release; one row each. */
export function fromHits(hits: TrackHit[]): Candidate[] {
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const h of hits) {
    const key = `${h.recordingId}|${h.release.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      key,
      releaseId: h.release.id,
      releaseGroupId: h.release.releaseGroupId,
      recordingIds: [h.recordingId],
      title: [h.title, h.artist].filter(Boolean).join(' · '),
      sub: [h.release.title, releaseLine(h.release)].filter(Boolean).join(' · '),
    });
  }
  return out;
}

/** AcoustID names recordings, MusicBrainz the releases they're on; any of them may be the song. */
export function fromHeard(heard: HeardFile): Candidate[] {
  return heard.releases.map(r => ({
    key: r.id,
    releaseId: r.id,
    recordingIds: heard.recordingIds,
    title: [r.title, r.artist].filter(Boolean).join(' · '),
    sub: releaseLine({ ...r, type: heard.kinds[r.id] }),
  }));
}

/** The song's place on the release; null when none of the recordings is on it. */
export function fillFrom(r: Release, recordingIds: string[]): LookupFill | null {
  const t = r.tracks.find(x => recordingIds.includes(x.recordingId));
  if (!t) return null;
  return {
    title: t.title,
    artists: t.artist || r.artist,
    album: r.title,
    albumArtists: r.albumArtist || r.artist,
    year: r.year != null ? String(r.year) : '',
    genres: r.genres.join(', '),
    disc: String(t.disc),
    track: String(t.position),
  };
}
