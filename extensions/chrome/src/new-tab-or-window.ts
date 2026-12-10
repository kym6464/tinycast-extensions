import { closeMainWindow, getPreferenceValues, showToast, Toast } from "@raycast/api";
import { newTabOrChromeWindow } from "./utils/chrome";

interface Preferences {
  profileDirectory?: string;
}

export default async function Command() {
  try {
    await closeMainWindow();
    const { profileDirectory } = getPreferenceValues<Preferences>();
    await newTabOrChromeWindow(profileDirectory);
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Failed to open new Chrome tab",
      message: String(error),
    });
  }
}
