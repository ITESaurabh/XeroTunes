import type { PowerAction } from '../../main/utils/powerCommand';

/** `minutes` is the preset picked, so the dialog can show it selected. */
export type SleepTimer =
  { kind: 'minutes'; minutes: number; endsAt: number } | { kind: 'track' } | { kind: 'queue' };

export const SLEEP_MINUTES = [15, 30, 45, 60, 90] as const;

/** With fade out on, the volume ramps down over this long before the stop point. */
export const SLEEP_FADE_MS = 30_000;

/** Whether `ended` on the current track should stop instead of advancing. */
export function stopsAtEnd(timer: SleepTimer | null, isLastInQueue: boolean): boolean {
  if (timer?.kind === 'track') return true;
  return timer?.kind === 'queue' && isLastInQueue;
}

/**
 * Ms until the timer stops playback. Null when it isn't counting down: a queue
 * timer before the last track, or a track of unknown length.
 */
export function sleepLeftMs(
  timer: SleepTimer | null,
  now: number,
  trackLeftMs: number | null,
  isLastInQueue: boolean
): number | null {
  if (!timer) return null;
  if (timer.kind === 'minutes') return timer.endsAt - now;
  return stopsAtEnd(timer, isLastInQueue) ? trackLeftMs : null;
}

/** Volume multiplier: ramps from 1 to 0 over the last SLEEP_FADE_MS before the stop. */
export function sleepGain(leftMs: number | null, fade: boolean): number {
  if (!fade || leftMs == null) return 1;
  return Math.min(1, Math.max(0, leftMs / SLEEP_FADE_MS));
}

export type SleepAction = 'pause' | 'quit' | PowerAction;

/** Time to cancel a sleep, sign out or shutdown before it happens. */
export const POWER_COUNTDOWN_MS = 60_000;

const SLEEP_VERB: Record<SleepAction, string> = {
  pause: 'Stops',
  quit: 'Closes the app',
  sleep: 'Puts the computer to sleep',
  signout: 'Signs you out',
  shutdown: 'Shuts down the computer',
};

export function sleepVerb(action: SleepAction): string {
  return SLEEP_VERB[action];
}

export function sleepReadout(leftMs: number): { value: number; unit: 'min' | 's' } {
  const s = Math.max(0, Math.ceil(leftMs / 1000));
  return s >= 60 ? { value: Math.ceil(s / 60), unit: 'min' } : { value: s, unit: 's' };
}

export function sleepLabel(timer: SleepTimer, now: number, action: SleepAction = 'pause'): string {
  const verb = SLEEP_VERB[action];
  if (timer.kind === 'track') return `${verb} after this song`;
  if (timer.kind === 'queue') return `${verb} after the queue`;
  return `${verb} in ${Math.max(1, Math.ceil((timer.endsAt - now) / 60_000))} min`;
}
