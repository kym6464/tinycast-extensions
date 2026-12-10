import { closeMainWindow, showToast, Toast } from "@raycast/api";
import { focusOrNewGhosttyWindow } from "./utils/ghostty";

export default async function Command() {
  try {
    await closeMainWindow();
    await focusOrNewGhosttyWindow();
  } catch (error) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Failed to focus or open Ghostty",
      message: String(error),
    });
  }
}
