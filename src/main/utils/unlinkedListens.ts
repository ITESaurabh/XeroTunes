// Not only a null TrackId: a song removed and added back gets a new Id.
export const UNLINKED_LISTEN =
  'NOT EXISTS (SELECT 1 FROM Track WHERE Track.Id = PlayHistory.TrackId)';

export const RELINK_LISTEN = `UPDATE PlayHistory SET TrackId = ?
  WHERE StartedAt = ? AND Title = ? AND ${UNLINKED_LISTEN}`;
