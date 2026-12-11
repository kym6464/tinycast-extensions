import CoreGraphics
import Foundation

@_silgen_name("CGSMainConnectionID")
func CGSMainConnectionID() -> Int32

@_silgen_name("CGSGetActiveSpace")
func CGSGetActiveSpace(_ cid: Int32) -> UInt64

@_silgen_name("CGSCopyManagedDisplaySpaces")
func CGSCopyManagedDisplaySpaces(_ cid: Int32) -> CFArray

struct SpaceEntry: Codable {
    let uuid: String
    let index: Int
    let display: String
    let active: Bool
}

struct SpaceInfoOutput: Codable {
    let activeSpaceUUID: String
    let activeSpaceIndex: Int
    let spaces: [SpaceEntry]
}

let cid = CGSMainConnectionID()
let activeID = CGSGetActiveSpace(cid)

var spaces: [SpaceEntry] = []
var activeUUID = ""
var activeIndex = 1
var fallbackUUID = ""

if let displays = CGSCopyManagedDisplaySpaces(cid) as? [[String: Any]] {
    var desktopCounter = 0
    for display in displays {
        let displayName = display["Display Identifier"] as? String ?? "Main"
        if fallbackUUID.isEmpty,
           let cur = display["Current Space"] as? [String: Any],
           let curUUID = cur["uuid"] as? String, !curUUID.isEmpty {
            fallbackUUID = curUUID
        }
        guard let rawSpaces = display["Spaces"] as? [[String: Any]] else { continue }
        for raw in rawSpaces {
            let sid = raw["id64"] as? UInt64 ?? 0
            let uuid = raw["uuid"] as? String ?? ""
            guard !uuid.isEmpty else { continue }
            desktopCounter += 1
            let isActive = (sid == activeID)
            if isActive {
                activeUUID = uuid
                activeIndex = desktopCounter
            }
            spaces.append(
                SpaceEntry(
                    uuid: uuid,
                    index: desktopCounter,
                    display: displayName,
                    active: isActive
                )
            )
        }
    }
}

if activeUUID.isEmpty {
    activeUUID = fallbackUUID
    if let match = spaces.first(where: { $0.uuid == activeUUID }) {
        activeIndex = match.index
    }
}

guard !activeUUID.isEmpty else {
    fputs("Unable to determine active macOS Space.\n", stderr)
    exit(1)
}

let output = SpaceInfoOutput(
    activeSpaceUUID: activeUUID,
    activeSpaceIndex: activeIndex,
    spaces: spaces
)

let encoder = JSONEncoder()
if let data = try? encoder.encode(output), let json = String(data: data, encoding: .utf8) {
    print(json)
} else {
    exit(1)
}
