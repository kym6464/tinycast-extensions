import ApplicationServices
import CoreGraphics
import Foundation

// Usage: current-space-windows <AppOwnerName>
// Inspects on-screen normal windows on the current macOS Space(s) for the given app owner name.
// Exits 0 if 1+ matching windows are on the current Space (printing each title on its own line,
// front-to-back, when available), or exits 1 if none are on the current Space.
guard CommandLine.arguments.count >= 2 else {
    fputs("Usage: current-space-windows <AppOwnerName>\n", stderr)
    exit(2)
}
let targetOwner = CommandLine.arguments[1]

let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
guard let windowList = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
    exit(1)
}

var matchedWindows: [[String: Any]] = []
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
    matchedWindows.append(info)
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
