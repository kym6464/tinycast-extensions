import { execFile } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { closeMainWindow, environment, getPreferenceValues, showToast, Toast } from "@raycast/api";

const execFileAsync = promisify(execFile);

interface Preferences {
  defaultFolder?: string;
}

function appleScriptString(value: string): string {
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}

async function getCurrentSpaceFinderWindows(): Promise<{ hasWindow: boolean; titles: string[] }> {
  const helperPath = path.join(environment.assetsPath, "current-space-windows");
  try {
    const { stdout } = await execFileAsync(helperPath, ["Finder"]);
    const titles = stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    return { hasWindow: true, titles };
  } catch {
    return { hasWindow: false, titles: [] };
  }
}

async function bounceIfFrontmost(): Promise<boolean> {
  const helperPath = path.join(environment.assetsPath, "current-space-windows");
  try {
    await execFileAsync(helperPath, ["--bounce-from", "Finder"]);
    return true;
  } catch {
    return false;
  }
}

export default async function Command() {
  try {
    await closeMainWindow();

    if (await bounceIfFrontmost()) {
      return;
    }

    const { defaultFolder } = getPreferenceValues<Preferences>();
    const targetFolder = defaultFolder && defaultFolder.trim() ? defaultFolder.trim() : os.homedir();
    const { hasWindow, titles } = await getCurrentSpaceFinderWindows();

    const titleLiteral = appleScriptString(titles[0] ?? "");
    const folderLiteral = appleScriptString(targetFolder);

    const script = `
      tell application "Finder"
        if ${hasWindow ? "true" : "false"} and (count of Finder windows) > 0 then
          set targetWin to missing value
          set targetTitle to ${titleLiteral}
          if targetTitle is not "" then
            repeat with w in Finder windows
              if (name of w) is targetTitle then
                set targetWin to w
                exit repeat
              end if
            end repeat
          end if
          if targetWin is missing value then
            set targetWin to front Finder window
          end if
          set index of targetWin to 1
          activate
        else
          set newWin to make new Finder window to (POSIX file ${folderLiteral})
          set index of newWin to 1
          activate
        end if
      end tell
    `;

    await execFileAsync("/usr/bin/osascript", ["-e", script]);
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Failed to focus or open Finder",
      message: String(error),
    });
  }
}
