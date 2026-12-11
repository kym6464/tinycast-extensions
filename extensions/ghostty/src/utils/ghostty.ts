import { execFile } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { environment } from "@raycast/api";

const execFileAsync = promisify(execFile);

export interface CurrentSpaceWindows {
  hasWindow: boolean;
  titles: string[];
}

export function appleScriptString(value: string): string {
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}

export function normalizeDir(dir: string): string {
  const resolved = path.resolve(dir);
  return resolved.length > 1 ? resolved.replace(/\/+$/, "") : resolved;
}

export async function runAppleScript(script: string): Promise<string> {
  const { stdout } = await execFileAsync("/usr/bin/osascript", ["-e", script]);
  return stdout.trim();
}

export async function getCurrentSpaceWindows(): Promise<CurrentSpaceWindows> {
  const helperPath = path.join(environment.assetsPath, "current-space-windows");
  try {
    const { stdout } = await execFileAsync(helperPath, ["Ghostty"]);
    const titles = stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    return { hasWindow: true, titles };
  } catch {
    return { hasWindow: false, titles: [] };
  }
}

export async function bounceIfFrontmost(): Promise<boolean> {
  const helperPath = path.join(environment.assetsPath, "current-space-windows");
  try {
    await execFileAsync(helperPath, ["--bounce-from", "Ghostty"]);
    return true;
  } catch {
    return false;
  }
}

export async function focusOrNewGhosttyWindow(): Promise<void> {
  if (await bounceIfFrontmost()) {
    return;
  }

  const { hasWindow, titles } = await getCurrentSpaceWindows();
  const titleLiteral = appleScriptString(titles[0] ?? "");

  await runAppleScript(`
    if not (application "Ghostty" is running) then
      tell application "Ghostty" to activate
      return
    end if

    tell application "Ghostty"
      if ${hasWindow ? "true" : "false"} and (count of windows) > 0 then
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
        activate window targetWin
        activate
      else
        set newWin to new window
        activate window newWin
        activate
      end if
    end tell
  `);
}

export async function newTabOrGhosttyWindow(): Promise<void> {
  const { hasWindow, titles } = await getCurrentSpaceWindows();
  const titleLiteral = appleScriptString(titles[0] ?? "");
  const homeLiteral = appleScriptString(os.homedir());

  await runAppleScript(`
    if not (application "Ghostty" is running) then
      tell application "Ghostty" to activate
      return
    end if

    tell application "Ghostty"
      set cfg to new surface configuration
      set initial working directory of cfg to ${homeLiteral}
      if ${hasWindow ? "true" : "false"} and (count of windows) > 0 then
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
        set newTab to new tab in targetWin with configuration cfg
        select tab newTab
        activate window targetWin
        activate
      else
        set newWin to new window with configuration cfg
        activate window newWin
        activate
      end if
    end tell
  `);
}

export async function openDirectoriesInGhostty(directories: string[]): Promise<void> {
  const normalized = [...new Set(directories.map(normalizeDir))];
  if (normalized.length === 0) return;

  const { hasWindow, titles } = await getCurrentSpaceWindows();
  const titlesListLiteral = `{${titles.map(appleScriptString).join(", ")}}`;
  const dirListLiteral = `{${normalized.map(appleScriptString).join(", ")}}`;

  await runAppleScript(`
    on normalizePath(p)
      set s to p as text
      repeat while (length of s) > 1 and (character -1 of s) is "/"
        set s to text 1 thru -2 of s
      end repeat
      return s
    end normalizePath

    set dirList to ${dirListLiteral}
    set spaceTitles to ${titlesListLiteral}

    tell application "Ghostty"
      set candidateWins to {}
      if ${hasWindow ? "true" : "false"} and (count of windows) > 0 then
        if (count of spaceTitles) > 0 then
          repeat with titleName in spaceTitles
            repeat with w in windows
              if (name of w) is (titleName as text) then
                set end of candidateWins to w
                exit repeat
              end if
            end repeat
          end repeat
        end if
        if (count of candidateWins) is 0 then
          set candidateWins to {front window}
        end if
      end if

      set targetWin to missing value
      if (count of candidateWins) > 0 then
        set targetWin to item 1 of candidateWins
      end if

      set focusedWin to targetWin

      repeat with dirPath in dirList
        set wantedDir to dirPath as text
        set matched to false

        repeat with w in candidateWins
          repeat with t in tabs of w
            repeat with term in terminals of t
              set termDir to ""
              try
                set termDir to my normalizePath(working directory of term)
              end try
              if termDir is wantedDir then
                select tab t
                focus term
                set focusedWin to w
                set matched to true
                exit repeat
              end if
            end repeat
            if matched then exit repeat
          end repeat
          if matched then exit repeat
        end repeat

        if not matched then
          set cfg to new surface configuration
          set initial working directory of cfg to wantedDir
          if targetWin is missing value then
            set targetWin to new window with configuration cfg
            set end of candidateWins to targetWin
          else
            set newTab to new tab in targetWin with configuration cfg
            select tab newTab
          end if
          set focusedWin to targetWin
        end if
      end repeat

      if focusedWin is not missing value then
        activate window focusedWin
      end if
      activate
    end tell
  `);
}
