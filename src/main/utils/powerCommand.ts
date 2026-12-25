export type PowerAction = 'sleep' | 'signout' | 'shutdown';

export const POWER_ACTIONS: readonly PowerAction[] = ['sleep', 'signout', 'shutdown'];

export interface PowerCommand {
  file: string;
  args: string[];
}

/** Force skips save prompts (Windows) or inhibitors (Linux); macOS can't force without root. */
export function canForcePower(platform: string, action: PowerAction): boolean {
  if (platform === 'win32') return action !== 'sleep';
  return platform === 'linux' && action === 'shutdown';
}

export function powerCommand(
  platform: string,
  action: PowerAction,
  force: boolean
): PowerCommand | null {
  const forced = force && canForcePower(platform, action);
  if (platform === 'win32') {
    if (action === 'sleep') {
      // rundll32's SetSuspendState hibernates instead when hibernation is on.
      return {
        file: 'powershell.exe',
        args: [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false)",
        ],
      };
    }
    if (action === 'signout') return { file: 'shutdown', args: forced ? ['/l', '/f'] : ['/l'] };
    return { file: 'shutdown', args: forced ? ['/s', '/f', '/t', '0'] : ['/s', '/t', '0'] };
  }
  if (platform === 'darwin') {
    if (action === 'sleep') return { file: 'pmset', args: ['sleepnow'] };
    // Asks for Automation permission on first use (NSAppleEventsUsageDescription).
    const verb = action === 'signout' ? 'log out' : 'shut down';
    return { file: 'osascript', args: ['-e', `tell application "System Events" to ${verb}`] };
  }
  if (platform === 'linux') {
    if (action === 'sleep') return { file: 'systemctl', args: ['suspend'] };
    // ponytail: no Linux sign out; each desktop has its own command and `loginctl
    // terminate-session` kills apps unsaved. Add per-desktop commands if asked.
    if (action === 'signout') return null;
    return { file: 'systemctl', args: forced ? ['poweroff', '-i'] : ['poweroff'] };
  }
  return null;
}

export function supportedPowerActions(platform: string): PowerAction[] {
  return POWER_ACTIONS.filter(action => powerCommand(platform, action, false) !== null);
}
