import { useEffect } from 'react';

export interface KeyboardShortcut {
  key: string;
  ctrl?: boolean;
  alt?: boolean;
  shift?: boolean;
  meta?: boolean;
  action: (event: KeyboardEvent) => void;
  preventDefault?: boolean;
  /**
   * For app-wide keys: stand down while a text field, dialog or menu has the
   * keyboard, or when the focused control already handled the key.
   */
  yieldToFocus?: boolean;
  description?: string;
}

export interface ShortcutDeps {
  [key: string]: unknown;
}

export const IS_MAC = navigator.userAgent.includes('Mac');

type KeyState = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>;

export function matchesShortcut(shortcut: ShortcutKeys, event: KeyState): boolean {
  const { key, ctrl = false, alt = false, shift = false } = shortcut;
  const keyMatches = event.key.toLowerCase() === key.toLowerCase();
  const ctrlMatches = ctrl ? event.ctrlKey || event.metaKey : !event.ctrlKey && !event.metaKey;
  const altMatches = alt ? event.altKey : !event.altKey;
  // AZERTY types the top-row digits with Shift held.
  const shiftMatches = shift ? event.shiftKey : !event.shiftKey || /^\d$/.test(key);
  return keyMatches && ctrlMatches && altMatches && shiftMatches;
}

// Checkboxes, radios and sliders don't take typing, but Space and the arrows work them.
const TEXT_ENTRY =
  'textarea, select, input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="reset"], [type="file"], [type="color"])';
const MODAL = '[role="dialog"], [role="menu"], [role="listbox"]';

export function focusOwnsKey(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest(`${TEXT_ENTRY}, ${MODAL}`)) return true;
  return (key === ' ' || key.startsWith('Arrow')) && target instanceof HTMLInputElement;
}

const NO_DEPS: ShortcutDeps = {};

/** Re-binds the keydown listener whenever `shortcuts` or `deps` change. */
export const useKeyboardShortcuts = (
  shortcuts: KeyboardShortcut[],
  deps: ShortcutDeps = NO_DEPS
): void => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      shortcuts.forEach(shortcut => {
        if (!matchesShortcut(shortcut, event)) return;
        if (
          shortcut.yieldToFocus &&
          (event.defaultPrevented || focusOwnsKey(event.target, event.key))
        ) {
          return;
        }
        if (shortcut.preventDefault !== false) event.preventDefault();
        shortcut.action(event);
      });
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shortcuts, deps]);
};

const KEY_LABELS: Record<string, string> = {
  ' ': 'Space',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
  escape: 'Esc',
};

const CTRL_LABEL = IS_MAC ? '⌃' : 'Ctrl';

export type ShortcutKeys = Pick<KeyboardShortcut, 'key' | 'ctrl' | 'alt' | 'shift' | 'meta'>;

export const shortcutParts = (shortcut: ShortcutKeys): string[] => {
  const parts: string[] = [];

  if (shortcut.ctrl) parts.push(CTRL_LABEL);
  if (shortcut.alt) parts.push('Alt');
  if (shortcut.shift) parts.push('Shift');
  if (shortcut.meta) parts.push(IS_MAC ? '⌘' : 'Meta');

  parts.push(KEY_LABELS[shortcut.key.toLowerCase()] ?? shortcut.key.toUpperCase());

  return parts;
};

/** Display form, e.g. "Ctrl+K". */
export const formatShortcut = (shortcut: ShortcutKeys): string => shortcutParts(shortcut).join('+');

export interface ShortcutDefinition {
  key: string;
  ctrl?: boolean;
  description: string;
}

export const SHORTCUTS: Record<string, ShortcutDefinition> = {
  SEARCH: {
    key: 'k',
    ctrl: true,
    description: 'Open search dialog',
  },
  ESCAPE: {
    key: 'Escape',
    description: 'Close dialogs / Go back',
  },
};
