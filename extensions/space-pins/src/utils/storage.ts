import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type PinKind = "link" | "note";

export interface PinItem {
  id: string;
  kind: PinKind;
  title?: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface SpaceRecord {
  name?: string;
  items: PinItem[];
  updatedAt: number;
}

export interface SpacePinsStore {
  version: 1;
  spaces: Record<string, SpaceRecord>;
}

export function getStorePath(): string {
  const xdg = process.env.XDG_CONFIG_HOME?.trim();
  const base = xdg || path.join(os.homedir(), ".config");
  return path.join(base, "space-pins", "pins.json");
}

function emptyStore(): SpacePinsStore {
  return { version: 1, spaces: {} };
}

export function loadStore(): SpacePinsStore {
  const filePath = getStorePath();
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<SpacePinsStore>;
    if (parsed && typeof parsed.spaces === "object" && parsed.spaces !== null) {
      return { version: 1, spaces: parsed.spaces };
    }
  } catch {
    // Missing or unreadable store starts empty.
  }
  return emptyStore();
}

export function saveStore(store: SpacePinsStore): void {
  const filePath = getStorePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, `${JSON.stringify(store, null, 2)}\n`, "utf8");
  fs.renameSync(tmpPath, filePath);
}

function ensureSpace(store: SpacePinsStore, spaceUUID: string): SpaceRecord {
  if (!store.spaces[spaceUUID]) {
    store.spaces[spaceUUID] = { items: [], updatedAt: Date.now() };
  }
  return store.spaces[spaceUUID];
}

export function addPin(
  spaceUUID: string,
  input: { kind: PinKind; title?: string; content: string },
): SpacePinsStore {
  const store = loadStore();
  const space = ensureSpace(store, spaceUUID);
  const now = Date.now();
  const item: PinItem = {
    id: crypto.randomUUID(),
    kind: input.kind,
    title: input.title?.trim() || undefined,
    content: input.content.trim(),
    createdAt: now,
    updatedAt: now,
  };
  space.items.unshift(item);
  space.updatedAt = now;
  saveStore(store);
  return store;
}

export function updatePin(
  spaceUUID: string,
  pinId: string,
  input: { kind: PinKind; title?: string; content: string },
): SpacePinsStore {
  const store = loadStore();
  const space = store.spaces[spaceUUID];
  if (!space) return store;
  const now = Date.now();
  space.items = space.items.map((item) =>
    item.id === pinId
      ? {
          ...item,
          kind: input.kind,
          title: input.title?.trim() || undefined,
          content: input.content.trim(),
          updatedAt: now,
        }
      : item,
  );
  space.updatedAt = now;
  saveStore(store);
  return store;
}

export function deletePin(spaceUUID: string, pinId: string): SpacePinsStore {
  const store = loadStore();
  const space = store.spaces[spaceUUID];
  if (!space) return store;
  space.items = space.items.filter((item) => item.id !== pinId);
  space.updatedAt = Date.now();
  if (space.items.length === 0 && !space.name) {
    delete store.spaces[spaceUUID];
  }
  saveStore(store);
  return store;
}

export function movePin(fromSpaceUUID: string, toSpaceUUID: string, pinId: string): SpacePinsStore {
  if (fromSpaceUUID === toSpaceUUID) return loadStore();
  const store = loadStore();
  const source = store.spaces[fromSpaceUUID];
  if (!source) return store;
  const item = source.items.find((i) => i.id === pinId);
  if (!item) return store;

  const now = Date.now();
  source.items = source.items.filter((i) => i.id !== pinId);
  source.updatedAt = now;
  if (source.items.length === 0 && !source.name) {
    delete store.spaces[fromSpaceUUID];
  }

  const dest = ensureSpace(store, toSpaceUUID);
  dest.items.unshift({ ...item, updatedAt: now });
  dest.updatedAt = now;

  saveStore(store);
  return store;
}

export function renameSpace(spaceUUID: string, name: string): SpacePinsStore {
  const store = loadStore();
  const trimmed = name.trim();
  if (!trimmed) {
    const existing = store.spaces[spaceUUID];
    if (existing) {
      delete existing.name;
      existing.updatedAt = Date.now();
      if (existing.items.length === 0) {
        delete store.spaces[spaceUUID];
      }
    }
  } else {
    const space = ensureSpace(store, spaceUUID);
    space.name = trimmed;
    space.updatedAt = Date.now();
  }
  saveStore(store);
  return store;
}

export function cleanupClosedSpaces(openSpaceUUIDs: Set<string>): { store: SpacePinsStore; removedCount: number } {
  const store = loadStore();
  let removedCount = 0;
  for (const uuid of Object.keys(store.spaces)) {
    if (!openSpaceUUIDs.has(uuid)) {
      delete store.spaces[uuid];
      removedCount += 1;
    }
  }
  if (removedCount > 0) {
    saveStore(store);
  }
  return { store, removedCount };
}
