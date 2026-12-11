import AppKit
import ApplicationServices
import CoreGraphics
import Foundation

@_silgen_name("CGSMainConnectionID")
func CGSMainConnectionID() -> Int32

@_silgen_name("CGSGetActiveSpace")
func CGSGetActiveSpace(_ cid: Int32) -> UInt64

@_silgen_name("CGSCopySpacesForWindows")
func CGSCopySpacesForWindows(_ cid: Int32, _ selector: Int32, _ windowIDs: CFArray) -> CFArray

// Usage:
//   current-space-windows <AppOwnerName>
//     Exits 0 if 1+ matching windows exist on the current Space (including hidden windows
//     when the app is hidden), printing each title on its own line front-to-back; exits 1 otherwise.
//
//   current-space-windows --bounce-from <AppOwnerName>
//     If <AppOwnerName> is currently frontmost, activates the next normal app window behind it
//     on the current Space and exits 0 (even if no other window exists). Exits 1 if not frontmost.

let ignoredBounceOwners: Set<String> = [
    "Tinycast",
    "SpaceBrowser",
    "Window Server",
    "Control Center",
    "Notification Center",
    "Dock",
    "SystemUIServer",
]

func bounceIfFrontmost(targetOwner: String) -> Never {
    // If Tinycast is still closing its palette, wait briefly for focus to return to the underlying app.
    var frontmost = NSWorkspace.shared.frontmostApplication
    var attempts = 0
    while frontmost?.localizedName == "Tinycast" && attempts < 6 {
        Thread.sleep(forTimeInterval: 0.025)
        frontmost = NSWorkspace.shared.frontmostApplication
        attempts += 1
    }

    guard let front = frontmost, front.localizedName == targetOwner else {
        exit(1)
    }

    let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
    guard let windowList = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
        exit(0)
    }

    for info in windowList {
        guard let owner = info[kCGWindowOwnerName as String] as? String,
              let pid = info[kCGWindowOwnerPID as String] as? pid_t,
              pid != front.processIdentifier,
              owner != targetOwner,
              !ignoredBounceOwners.contains(owner),
              let layer = info[kCGWindowLayer as String] as? Int,
              layer == 0,
              let bounds = info[kCGWindowBounds as String] as? [String: Any],
              let width = bounds["Width"] as? Double,
              let height = bounds["Height"] as? Double,
              width >= 100 && height >= 100 else {
            continue
        }

        if let nextApp = NSRunningApplication(processIdentifier: pid),
           nextApp.activationPolicy == .regular {
            nextApp.activate()
            print("bounced")
            exit(0)
        }
    }

    print("none")
    exit(0)
}

guard CommandLine.arguments.count >= 2 else {
    fputs("Usage: current-space-windows [--bounce-from] <AppOwnerName>\n", stderr)
    exit(2)
}

if CommandLine.arguments[1] == "--bounce-from" {
    guard CommandLine.arguments.count >= 3 else {
        fputs("Usage: current-space-windows --bounce-from <AppOwnerName>\n", stderr)
        exit(2)
    }
    bounceIfFrontmost(targetOwner: CommandLine.arguments[2])
}

let targetOwner = CommandLine.arguments[1]

func collectOnScreenMatches(owner targetOwner: String) -> [[String: Any]] {
    let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
    guard let windowList = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
        return []
    }
    var matches: [[String: Any]] = []
    for info in windowList {
        guard let owner = info[kCGWindowOwnerName as String] as? String,
              owner == targetOwner,
              let layer = info[kCGWindowLayer as String] as? Int,
              layer == 0 else {
            continue
        }
        if let bounds = info[kCGWindowBounds as String] as? [String: Any],
           let width = bounds["Width"] as? Double,
           let height = bounds["Height"] as? Double,
           width < 50 || height < 50 {
            continue
        }
        matches.append(info)
    }
    return matches
}

func collectHiddenSpaceMatches(owner targetOwner: String) -> [[String: Any]] {
    let hiddenPIDs = Set(
        NSWorkspace.shared.runningApplications
            .filter { $0.localizedName == targetOwner && $0.isHidden }
            .map { $0.processIdentifier }
    )
    guard !hiddenPIDs.isEmpty else { return [] }

    let cid = CGSMainConnectionID()
    let activeSpace = CGSGetActiveSpace(cid)
    let options: CGWindowListOption = [.optionAll, .excludeDesktopElements]
    guard let windowList = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
        return []
    }

    var matches: [[String: Any]] = []
    for info in windowList {
        guard let pid = info[kCGWindowOwnerPID as String] as? pid_t,
              hiddenPIDs.contains(pid),
              let layer = info[kCGWindowLayer as String] as? Int,
              layer == 0,
              let wid = info[kCGWindowNumber as String] as? Int,
              let bounds = info[kCGWindowBounds as String] as? [String: Any],
              let width = bounds["Width"] as? Double,
              let height = bounds["Height"] as? Double,
              width >= 50 && height >= 50 else {
            continue
        }
        let spaces = CGSCopySpacesForWindows(cid, 0x7, [wid] as CFArray) as? [UInt64] ?? []
        if spaces.contains(activeSpace) {
            matches.append(info)
        }
    }
    return matches
}

var matchedWindows = collectOnScreenMatches(owner: targetOwner)
if matchedWindows.isEmpty {
    matchedWindows = collectHiddenSpaceMatches(owner: targetOwner)
}

guard !matchedWindows.isEmpty else {
    exit(1)
}

let axTrusted = AXIsProcessTrusted()
var axWindowsByPID: [pid_t: [AXUIElement]] = [:]

func titleForWindow(_ win: [String: Any]) -> String? {
    if let name = win[kCGWindowName as String] as? String, !name.isEmpty {
        return name
    }
    guard axTrusted,
          let pid = win[kCGWindowOwnerPID as String] as? pid_t,
          let bounds = win[kCGWindowBounds as String] as? [String: Any],
          let targetX = bounds["X"] as? Double,
          let targetY = bounds["Y"] as? Double else {
        return nil
    }
    let axWindows: [AXUIElement]
    if let cached = axWindowsByPID[pid] {
        axWindows = cached
    } else {
        let appRef = AXUIElementCreateApplication(pid)
        var value: AnyObject?
        if AXUIElementCopyAttributeValue(appRef, kAXWindowsAttribute as CFString, &value) == .success,
           let list = value as? [AXUIElement] {
            axWindowsByPID[pid] = list
            axWindows = list
        } else {
            axWindowsByPID[pid] = []
            return nil
        }
    }
    for axWin in axWindows {
        var posVal: AnyObject?
        if AXUIElementCopyAttributeValue(axWin, kAXPositionAttribute as CFString, &posVal) == .success,
           let posVal = posVal,
           CFGetTypeID(posVal) == AXValueGetTypeID() {
            var point = CGPoint.zero
            AXValueGetValue(posVal as! AXValue, .cgPoint, &point)
            if abs(Double(point.x) - targetX) < 5 && abs(Double(point.y) - targetY) < 5 {
                var titleVal: AnyObject?
                if AXUIElementCopyAttributeValue(axWin, kAXTitleAttribute as CFString, &titleVal) == .success,
                   let title = titleVal as? String, !title.isEmpty {
                    return title
                }
            }
        }
    }
    return nil
}

for win in matchedWindows {
    if let title = titleForWindow(win) {
        print(title)
    }
}
exit(0)
