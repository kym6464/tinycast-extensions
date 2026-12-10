import { closeMainWindow, showToast, Toast } from "@raycast/api";
import { newTabOrGhosttyWindow } from "./utils/ghostty";

export default async function Command() {
  try {
    await closeMainWindow();
    await newTabOrGhosttyWindow();
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Failed to open new Ghostty tab",
      message: String(error),
    });
  }
}
