import { useCallback, useEffect, useState } from "react";
import {
  Action,
  ActionPanel,
  Color,
  Icon,
  List,
  open,
  showToast,
  Toast,
} from "@raycast/api";
import { NoteDetail } from "./components/NoteDetail";
import { PinForm } from "./components/PinForm";
import { RenameSpaceForm } from "./components/RenameSpaceForm";
import { detectLinkType, getDefaultLinkTitle, NOTE_ICON } from "./utils/link-types";
import { formatSpaceTitle, getCurrentSpaceInfo, SpaceInfo } from "./utils/spaces";
import {
  cleanupClosedSpaces,
  deletePin,
  getStorePath,
  loadStore,
  movePin,
  PinItem,
  SpacePinsStore,
} from "./utils/storage";

function getDisplayTitle(item: PinItem): string {
  if (item.title?.trim()) return item.title.trim();
  if (item.kind === "link") {
    return getDefaultLinkTitle(item.content);
  }
  const firstLine = item.content.split(/\r?\n/).find((line) => line.trim())?.trim() ?? "Note";
  return firstLine.length > 72 ? `${firstLine.slice(0, 72)}…` : firstLine;
}

function getSubtitle(item: PinItem): string {
  if (item.kind === "link") {
    return item.content.replace(/^https?:\/\//i, "");
  }
  const lines = item.content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const preview = item.title ? lines.join(" · ") : lines.slice(1).join(" · ");
  return preview.length > 80 ? `${preview.slice(0, 80)}…` : preview;
}

export default function Command() {
  const [spaceInfo, setSpaceInfo] = useState<SpaceInfo | null>(null);
  const [store, setStore] = useState<SpacePinsStore>(() => loadStore());
  const [showOtherSpaces, setShowOtherSpaces] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const info = await getCurrentSpaceInfo();
      setSpaceInfo(info);
      setStore(loadStore());
    } catch (error) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Failed to detect current Space",
        message: String(error),
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const activeUUID = spaceInfo?.activeSpaceUUID ?? "";
  const activeIndex = spaceInfo?.activeSpaceIndex;
  const activeRecord = activeUUID ? store.spaces[activeUUID] : undefined;
  const activeLabel = formatSpaceTitle(activeRecord?.name, activeIndex);
  const currentItems = activeRecord?.items ?? [];

  const openSpaceMap = new Map<string, number>();
  for (const s of spaceInfo?.spaces ?? []) {
    openSpaceMap.set(s.uuid, s.index);
  }

  const otherSpaceEntries = Object.entries(store.spaces)
    .filter(([uuid, rec]) => uuid !== activeUUID && (rec.items.length > 0 || Boolean(rec.name)))
    .sort(([uuidA, recA], [uuidB, recB]) => {
      const idxA = openSpaceMap.get(uuidA) ?? Number.MAX_SAFE_INTEGER;
      const idxB = openSpaceMap.get(uuidB) ?? Number.MAX_SAFE_INTEGER;
      if (idxA !== idxB) return idxA - idxB;
      return recB.updatedAt - recA.updatedAt;
    });

  const closedSpaceCount = Object.keys(store.spaces).filter(
    (uuid) => uuid !== activeUUID && !openSpaceMap.has(uuid),
  ).length;

  async function handleOpenLink(url: string) {
    try {
      await open(url);
    } catch (error) {
      await showToast({
        style: Toast.Style.Failure,
        title: "Failed to open link",
        message: String(error),
      });
    }
  }

  async function handleDelete(spaceUUID: string, item: PinItem) {
    const updated = deletePin(spaceUUID, item.id);
    setStore(updated);
    await showToast({ style: Toast.Style.Success, title: "Removed pin" });
  }

  async function handleMoveToCurrent(fromSpaceUUID: string, item: PinItem) {
    if (!activeUUID) return;
    const updated = movePin(fromSpaceUUID, activeUUID, item.id);
    setStore(updated);
    await showToast({ style: Toast.Style.Success, title: `Moved to ${activeLabel}` });
  }

  async function handleCleanupClosed() {
    const openSet = new Set(openSpaceMap.keys());
    if (activeUUID) openSet.add(activeUUID);
    const { store: updated, removedCount } = cleanupClosedSpaces(openSet);
    setStore(updated);
    await showToast({
      style: Toast.Style.Success,
      title: removedCount > 0 ? `Cleaned up ${removedCount} closed Space(s)` : "No closed Spaces to clean up",
    });
  }

  function renderGlobalActions() {
    if (!activeUUID) return null;
    return (
      <ActionPanel.Section title="Space">
        <Action.Push
          title="Pin Link or Note"
          icon={Icon.Plus}
          shortcut={{ modifiers: ["cmd"], key: "n" }}
          target={<PinForm spaceUUID={activeUUID} spaceLabel={activeLabel} onSaved={setStore} />}
        />
        <Action.Push
          title="Pin Note"
          icon={Icon.Document}
          shortcut={{ modifiers: ["cmd", "shift"], key: "n" }}
          target={<PinForm spaceUUID={activeUUID} spaceLabel={activeLabel} initialKind="note" onSaved={setStore} />}
        />
        <Action.Push
          title="Rename Current Space"
          icon={Icon.Tag}
          shortcut={{ modifiers: ["cmd"], key: "r" }}
          target={
            <RenameSpaceForm
              spaceUUID={activeUUID}
              desktopIndex={activeIndex ?? 1}
              currentName={activeRecord?.name}
              onRenamed={setStore}
            />
          }
        />
        <Action
          title={showOtherSpaces ? "Hide Other Spaces" : `Show Other Spaces (${otherSpaceEntries.length})`}
          icon={showOtherSpaces ? Icon.EyeDisabled : Icon.Eye}
          shortcut={{ modifiers: ["cmd"], key: "o" }}
          onAction={() => setShowOtherSpaces((prev) => !prev)}
        />
        {closedSpaceCount > 0 ? (
          <Action
            title={`Clean Up Closed Spaces (${closedSpaceCount})`}
            icon={Icon.Trash}
            style={Action.Style.Destructive}
            onAction={handleCleanupClosed}
          />
        ) : null}
        <Action.ShowInFinder title="Reveal Pins JSON in Finder" path={getStorePath()} />
      </ActionPanel.Section>
    );
  }

  function renderPinItem(spaceUUID: string, spaceLabel: string, item: PinItem, isCurrentSpace: boolean) {
    const isLink = item.kind === "link";
    const linkType = isLink ? detectLinkType(item.content) : null;
    const icon = isLink && linkType ? linkType.icon : NOTE_ICON;
    const tag = isLink && linkType
      ? { value: linkType.label, color: linkType.tagColor }
      : { value: "Note", color: Color.Orange };

    return (
      <List.Item
        key={`${spaceUUID}:${item.id}`}
        icon={icon}
        title={getDisplayTitle(item)}
        subtitle={getSubtitle(item)}
        accessories={[{ tag }]}
        keywords={[item.content, item.title ?? "", tag.value]}
        actions={
          <ActionPanel>
            <ActionPanel.Section>
              {isLink ? (
                <Action title="Open Link" icon={Icon.Globe} onAction={() => handleOpenLink(item.content)} />
              ) : (
                <Action.Push
                  title="View Note"
                  icon={Icon.Document}
                  target={
                    <NoteDetail
                      spaceUUID={spaceUUID}
                      spaceLabel={spaceLabel}
                      item={item}
                      onChanged={setStore}
                    />
                  }
                />
              )}
              <Action.CopyToClipboard
                title={isLink ? "Copy URL" : "Copy Note"}
                content={item.content}
                shortcut={{ modifiers: ["cmd"], key: "c" }}
              />
              <Action.Push
                title="Edit Pin"
                icon={Icon.Pencil}
                shortcut={{ modifiers: ["cmd"], key: "e" }}
                target={
                  <PinForm
                    spaceUUID={spaceUUID}
                    spaceLabel={spaceLabel}
                    existing={item}
                    onSaved={setStore}
                  />
                }
              />
              {!isCurrentSpace && activeUUID ? (
                <Action
                  title="Move to Current Space"
                  icon={Icon.ArrowRight}
                  shortcut={{ modifiers: ["cmd"], key: "m" }}
                  onAction={() => handleMoveToCurrent(spaceUUID, item)}
                />
              ) : null}
              <Action
                title="Delete Pin"
                icon={Icon.Trash}
                style={Action.Style.Destructive}
                shortcut={{ modifiers: ["cmd"], key: "backspace" }}
                onAction={() => handleDelete(spaceUUID, item)}
              />
            </ActionPanel.Section>
            {renderGlobalActions()}
          </ActionPanel>
        }
      />
    );
  }

  return (
    <List
      isLoading={isLoading}
      navigationTitle={activeLabel}
      searchBarPlaceholder={`Search pins in ${activeLabel}...`}
    >
      {currentItems.length === 0 && !showOtherSpaces ? (
        <List.EmptyView
          icon={Icon.Pin}
          title={`No pins in ${activeLabel}`}
          description="Press Enter or ⌘N to pin a link or note to this Space, or ⌘R to name it."
          actions={
            activeUUID ? (
              <ActionPanel>
                <Action.Push
                  title="Pin Link or Note"
                  icon={Icon.Plus}
                  target={<PinForm spaceUUID={activeUUID} spaceLabel={activeLabel} onSaved={setStore} />}
                />
                {renderGlobalActions()}
              </ActionPanel>
            ) : undefined
          }
        />
      ) : (
        <List.Section
          title={activeLabel}
          subtitle={`${currentItems.length} ${currentItems.length === 1 ? "pin" : "pins"}`}
        >
          {currentItems.map((item) => renderPinItem(activeUUID, activeLabel, item, true))}
        </List.Section>
      )}

      {showOtherSpaces
        ? otherSpaceEntries.map(([uuid, rec]) => {
            const label = formatSpaceTitle(rec.name, openSpaceMap.get(uuid));
            return (
              <List.Section
                key={uuid}
                title={label}
                subtitle={`${rec.items.length} ${rec.items.length === 1 ? "pin" : "pins"}`}
              >
                {rec.items.map((item) => renderPinItem(uuid, label, item, false))}
              </List.Section>
            );
          })
        : null}
    </List>
  );
}
