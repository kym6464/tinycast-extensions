# Tinycast Extensions

Personal Raycast-compatible extensions for [Tinycast](https://tinycast.dev), focused on Space-aware macOS workflows using native AppleScript APIs and a shared Swift window-detection helper.

## Structure

```
tinycast-extensions/
├── shared/
│   ├── current-space-windows.swift   # Shared CGWindowList Space-detection helper
│   └── current-space-info.swift      # CoreGraphics active Space UUID & index helper
└── extensions/
    ├── ghostty/                      # Space-aware Ghostty commands (dist/ ready for Tinycast)
    ├── finder/                       # Space-aware Finder commands (dist/ ready for Tinycast)
    ├── chrome/                       # Space-aware Google Chrome commands (dist/ ready for Tinycast)
    ├── slack/                        # Toggle / summon Slack on current desktop (dist/ ready for Tinycast)
    └── space-pins/                   # Per-Space pinned links, notes, and Space naming (dist/ ready for Tinycast)
```

## Extensions

### Ghostty (`extensions/ghostty`)

Uses Ghostty’s native AppleScript API so new windows and tabs always stay inside a single Ghostty instance without spawning extra Dock icons.

- **Focus or New Ghostty Window**
  - If Ghostty is already frontmost, bounces focus back to the previous app on the current Space.
  - Otherwise, focuses the most recently active Ghostty window on the current Space, or creates a new one.
- **New Ghostty Tab**
  - If a Ghostty window exists on the current Space, opens a new tab in `~` and focuses it.
  - Otherwise, creates a new Ghostty window in `~` on the current Space.
- **Open with Ghostty**
  - Opens the currently selected Finder item(s) (resolving files to their parent directory, or falling back to the front Finder window’s folder if nothing is selected).
  - If a tab/split on the current Space is already in that folder, focuses that existing tab instead of opening a duplicate.
  - Otherwise, opens as new tab(s) in the current Space’s Ghostty window, or in a new window if none exists on the current Space.

### Finder (`extensions/finder`)

- **Focus or New Finder Window**
  - If Finder is already frontmost, bounces focus back to the previous app on the current Space.
  - Otherwise, focuses the most recently active Finder window on the current Space, or opens a new one (defaults to your Home folder; configurable via extension preferences).

### Google Chrome (`extensions/chrome`)

- **Focus or New Chrome Window**
  - If Chrome is already frontmost, bounces focus back to the previous app on the current Space.
  - Otherwise, focuses the most recently active Chrome window on the current Space, or opens a new one.
- **New Chrome Tab**
  - If a Chrome window exists on the current Space, opens a new tab in it and focuses it.
  - Otherwise, opens a new Chrome window on the current Space.

When opening a new Chrome window, you can optionally set a **Profile Directory** in extension preferences (e.g., `Default`, `Profile 1`). If left blank, it uses [space-browser](https://github.com/kym6464/space-browser)'s default profile (`~/.config/space-browser/config.json`) if configured, or Chrome's active profile otherwise.

### Slack (`extensions/slack`)

Pairs with macOS’s native **Dock → right-click Slack → Options → Assign To → All Desktops** setting so you can treat Slack like a Space-aware drawer.

- **Toggle Slack**
  - If Slack is already frontmost, bounces focus back to the previous app on the current Space.
  - Otherwise, summons/unhides Slack right on your current Space (zero permissions required).

### Space Pins (`extensions/space-pins`)

Lightweight per-Space task state stored in `~/.config/space-pins/pins.json` and keyed by each macOS Space’s persistent UUID.

- **Space Pins**
  - Lists links and notes pinned to the current Space, with optional friendly Space naming (`⌘R`, e.g., `Auth refactor · Desktop 2`).
  - Auto-detects link types and assigns icons for **Slack**, **Jira**, **Google Cloud**, generic web links (**Chrome**), and **Notes** (document icon).
  - Supports opening links (flows straight through [space-browser](https://github.com/kym6464/space-browser)), viewing/copying full notes, editing (`⌘E`), deleting (`⌘⌫`), viewing other Spaces (`⌘O`), moving pins to the current Space (`⌘M`), and cleaning up closed Spaces.
- **Pin to Current Space**
  - Quick form to pin a link (auto-filled from clipboard if it’s a URL) or note with an optional display name.

## Install in Tinycast

### From GitHub (recommended)

1. Open **Tinycast → Settings → Extensions → Install from GitHub → Install…**
2. Paste the URL for each extension you want:
   - Ghostty: `https://github.com/kym6464/tinycast-extensions/tree/main/extensions/ghostty`
   - Finder: `https://github.com/kym6464/tinycast-extensions/tree/main/extensions/finder`
   - Chrome: `https://github.com/kym6464/tinycast-extensions/tree/main/extensions/chrome`
   - Slack: `https://github.com/kym6464/tinycast-extensions/tree/main/extensions/slack`
   - Space Pins: `https://github.com/kym6464/tinycast-extensions/tree/main/extensions/space-pins`
3. Expand the extension under **Installed** (or open **Settings → Shortcuts**) to bind global hotkeys to individual commands.

*(Requires Apple Silicon; the bundled `current-space-windows` helper is compiled for `arm64`.)*

### Build from source

```sh
cd extensions/ghostty   # or extensions/finder, extensions/chrome, extensions/slack, extensions/space-pins
pnpm install
pnpm run build
```

Then open **Tinycast → Settings → Extensions → Add from folder → Choose…** and select `extensions/<name>/dist`.

### Updating after edits

Tinycast copies the built bundle from `dist/` into its Application Support folder and does not auto-refresh folder installs. After editing an extension, run `pnpm run build` in its folder and re-add `dist/`.

To rebuild the shared Swift helper after editing `shared/current-space-windows.swift`:

```sh
swiftc -O -framework AppKit -framework ApplicationServices -framework CoreGraphics \
  shared/current-space-windows.swift -o extensions/ghostty/assets/current-space-windows
cp extensions/ghostty/assets/current-space-windows extensions/finder/assets/current-space-windows
cp extensions/ghostty/assets/current-space-windows extensions/chrome/assets/current-space-windows
cp extensions/ghostty/assets/current-space-windows extensions/slack/assets/current-space-windows
swiftc -O shared/current-space-info.swift -o extensions/space-pins/assets/current-space-info
```

## Permissions

- **Automation:** On first run, macOS will ask for permission for Tinycast to control **Ghostty**, **Finder**, and/or **Google Chrome**.
- **Accessibility (optional):** Not required. If you keep windows of the same app open on multiple Spaces simultaneously and already have Accessibility enabled for Tinycast, the Swift helper uses it to match the exact window title on the current Space.

## Related

- [space-browser](https://github.com/kym6464/space-browser) — Space-aware macOS default browser router for Chrome so clicked links open in a new window on your current Space instead of yanking you to another Space, with temporary profile switching.
