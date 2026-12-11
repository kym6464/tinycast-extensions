import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { environment } from "@raycast/api";

const execFileAsync = promisify(execFile);

const CHROME_BINARY = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export interface CurrentSpaceWindows {
  hasWindow: boolean;
  titles: string[];
}

export function appleScriptString(value: string): string {
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}

export async function runAppleScript(script: string): Promise<string> {
  const { stdout } = await execFileAsync("/usr/bin/osascript", ["-e", script]);
  return stdout.trim();
}

export async function getCurrentSpaceChromeWindows(): Promise<CurrentSpaceWindows> {
  const helperPath = path.join(environment.assetsPath, "current-space-windows");
  try {
    const { stdout } = await execFileAsync(helperPath, ["Google Chrome"]);
    const titles = stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    return { hasWindow: true, titles };
  } catch {
    return { hasWindow: false, titles: [] };
  }
}

function resolveProfileDirectory(preferenceValue?: string): string | undefined {
  const trimmed = preferenceValue?.trim();
  if (trimmed) return trimmed;

  const xdgConfigHome = process.env.XDG_CONFIG_HOME?.trim();
  const configPath = path.join(
    xdgConfigHome || path.join(os.homedir(), ".config"),
    "space-browser",
    "config.json",
  );

  try {
    const raw = fs.readFileSync(configPath, "utf8");
    const parsed = JSON.parse(raw) as { defaultProfileDirectory?: unknown };
    if (typeof parsed.defaultProfileDirectory === "string" && parsed.defaultProfileDirectory.trim()) {
      return parsed.defaultProfileDirectory.trim();
    }
  } catch {
    // SpaceBrowser config is optional.
  }

  return undefined;
}

async function openNewChromeWindow(profileDirectory?: string): Promise<void> {
  if (profileDirectory) {
    const child = spawn(CHROME_BINARY, [`--profile-directory=${profileDirectory}`, "--new-window"], {
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    return;
  }

  await runAppleScript(`
    if not (application "Google Chrome" is running) then
      tell application "Google Chrome" to activate
      return
    end if

    tell application "Google Chrome"
      set newWin to make new window
      set index of newWin to 1
      activate
    end tell
  `);
}

async function bounceIfFrontmost(): Promise<boolean> {
  const helperPath = path.join(environment.assetsPath, "current-space-windows");
  try {
    await execFileAsync(helperPath, ["--bounce-from", "Google Chrome"]);
    return true;
  } catch {
    return false;
  }
}

export async function focusOrNewChromeWindow(profilePref?: string): Promise<void> {
  if (await bounceIfFrontmost()) {
    return;
  }

  const { hasWindow, titles } = await getCurrentSpaceChromeWindows();
  if (!hasWindow) {
    await openNewChromeWindow(resolveProfileDirectory(profilePref));
    return;
  }

  const titleLiteral = appleScriptString(titles[0] ?? "");
  const focused = await runAppleScript(`
    if not (application "Google Chrome" is running) then
      return "none"
    end if

    tell application "Google Chrome"
      if (count of windows) is 0 then
        return "none"
      end if

      set targetWin to missing value
      set targetTitle to ${titleLiteral}
      if targetTitle is not "" then
        repeat with w in windows
          if (name of w) is targetTitle then
            set targetWin to w
            exit repeat
          end if
        end repeat
      end if
      if targetWin is missing value then
        set targetWin to front window
      end if
      set index of targetWin to 1
      activate
      return "focused"
    end tell
  `);

  if (focused !== "focused") {
    await openNewChromeWindow(resolveProfileDirectory(profilePref));
  }
}

export async function newTabOrChromeWindow(profilePref?: string): Promise<void> {
  const { hasWindow, titles } = await getCurrentSpaceChromeWindows();
  if (!hasWindow) {
    await openNewChromeWindow(resolveProfileDirectory(profilePref));
    return;
  }

  const titleLiteral = appleScriptString(titles[0] ?? "");
  const opened = await runAppleScript(`
    if not (application "Google Chrome" is running) then
      return "none"
    end if

    tell application "Google Chrome"
      if (count of windows) is 0 then
        return "none"
      end if

      set targetWin to missing value
      set targetTitle to ${titleLiteral}
      if targetTitle is not "" then
        repeat with w in windows
          if (name of w) is targetTitle then
            set targetWin to w
            exit repeat
          end if
        end repeat
      end if
      if targetWin is missing value then
        set targetWin to front window
      end if
      tell targetWin
        make new tab at end of tabs
        set active tab index to (count of tabs)
      end tell
      set index of targetWin to 1
      activate
      return "tab"
    end tell
  `);

  if (opened !== "tab") {
    await openNewChromeWindow(resolveProfileDirectory(profilePref));
  }
}
