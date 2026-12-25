// Session only: a forgotten toggle ends with the app instead of silently stopping scrobbles for weeks.
let on = false;

export const isPrivate = (): boolean => on;

export function setPrivate(value: boolean): void {
  on = value;
}
