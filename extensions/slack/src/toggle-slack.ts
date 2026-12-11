import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { closeMainWindow, environment, showToast, Toast } from "@raycast/api";

const execFileAsync = promisify(execFile);

const SLACK_BUNDLE_ID = "com.tinyspeck.slackmacgap";

async function bounceIfFrontmost(): Promise<boolean> {
  const helperPath = path.join(environment.assetsPath, "current-space-windows");
  try {
    await execFileAsync(helperPath, ["--bounce-from", "Slack"]);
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

    await execFileAsync("/usr/bin/open", ["-b", SLACK_BUNDLE_ID]);
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Failed to toggle Slack",
      message: String(error),
    });
  }
}
