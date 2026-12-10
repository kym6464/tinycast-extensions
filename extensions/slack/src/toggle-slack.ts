import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { closeMainWindow, showToast, Toast } from "@raycast/api";

const execFileAsync = promisify(execFile);

const SLACK_BUNDLE_ID = "com.tinyspeck.slackmacgap";

const TOGGLE_JXA = `
ObjC.import("AppKit");
const apps = $.NSRunningApplication.runningApplicationsWithBundleIdentifier("${SLACK_BUNDLE_ID}");
if (apps.count > 0) {
  const app = apps.objectAtIndex(0);
  if (app.active) {
    app.hide;
    "hidden";
  } else {
    "summon";
  }
} else {
  "summon";
}
`;

export default async function Command() {
  try {
    await closeMainWindow();

    const { stdout } = await execFileAsync("/usr/bin/osascript", ["-l", "JavaScript", "-e", TOGGLE_JXA]);
    if (stdout.trim() === "summon") {
      await execFileAsync("/usr/bin/open", ["-b", SLACK_BUNDLE_ID]);
    }
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Failed to toggle Slack",
      message: String(error),
    });
  }
}
