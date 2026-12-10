import fs from "node:fs/promises";
import path from "node:path";
import {
  closeMainWindow,
  getFrontmostApplication,
  getSelectedFinderItems,
  popToRoot,
  showToast,
  Toast,
} from "@raycast/api";
import { openDirectoriesInGhostty, runAppleScript } from "./utils/ghostty";

async function resolveDirectories(items: { path: string }[]): Promise<string[]> {
  const results = await Promise.all(
    items.map(async (item) => {
      const info = await fs.stat(item.path);
      return info.isDirectory() ? item.path : path.dirname(item.path);
    }),
  );
  return [...new Set(results)];
}

async function getFrontFinderWindowDirectory(): Promise<string | null> {
  const app = await getFrontmostApplication();
  if (app.name !== "Finder") return null;

  const dir = await runAppleScript(
    `tell application "Finder"
      if (count of windows) > 0 then
        return POSIX path of (target of front window as alias)
      else
        return ""
      end if
    end tell`,
  );
  return dir || null;
}

export default async function Command() {
  try {
    let selectedItems: { path: string }[] = [];
    try {
      selectedItems = await getSelectedFinderItems();
    } catch {
      selectedItems = [];
    }

    let directories: string[] = [];
    if (selectedItems.length > 0) {
      directories = await resolveDirectories(selectedItems);
    } else {
      const fallbackDir = await getFrontFinderWindowDirectory();
      if (fallbackDir) {
        directories = [fallbackDir];
      }
    }

    if (directories.length === 0) {
      await showToast({
        style: Toast.Style.Failure,
        title: "No Finder item selected",
        message: "Select a file or folder in Finder to open in Ghostty.",
      });
      return;
    }

    await closeMainWindow();
    await openDirectoriesInGhostty(directories);
    await popToRoot();
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Cannot open in Ghostty",
      message: String(error),
    });
  }
}
