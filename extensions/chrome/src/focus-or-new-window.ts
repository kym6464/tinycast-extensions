import { closeMainWindow, getPreferenceValues, showToast, Toast } from "@raycast/api";
import { focusOrNewChromeWindow } from "./utils/chrome";

interface Preferences {
  profileDirectory?: string;
}

export default async function Command() {
  try {
    await closeMainWindow();
    const { profileDirectory } = getPreferenceValues<Preferences>();
    await focusOrNewChromeWindow(profileDirectory);
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Failed to focus or open Chrome",
      message: String(error),
    });
  }
}
