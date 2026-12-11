import { Action, ActionPanel, Detail, Icon, showToast, Toast, useNavigation } from "@raycast/api";
import { deletePin, PinItem, SpacePinsStore } from "../utils/storage";
import { PinForm } from "./PinForm";

interface NoteDetailProps {
  spaceUUID: string;
  spaceLabel: string;
  item: PinItem;
  onChanged: (store: SpacePinsStore) => void;
}

export function NoteDetail({ spaceUUID, spaceLabel, item, onChanged }: NoteDetailProps) {
  const { pop } = useNavigation();
  const markdown = item.title ? `# ${item.title}\n\n${item.content}` : item.content;

  async function handleDelete() {
    const updated = deletePin(spaceUUID, item.id);
    onChanged(updated);
    await showToast({ style: Toast.Style.Success, title: "Note deleted" });
    pop();
  }

  return (
    <Detail
      navigationTitle={item.title || "Pinned Note"}
      markdown={markdown}
      actions={
        <ActionPanel>
          <Action.CopyToClipboard title="Copy Note" content={item.content} />
          <Action.Push
            title="Edit Note"
            icon={Icon.Pencil}
            shortcut={{ modifiers: ["cmd"], key: "e" }}
            target={
              <PinForm
                spaceUUID={spaceUUID}
                spaceLabel={spaceLabel}
                existing={item}
                onSaved={(store) => {
                  onChanged(store);
                  pop();
                }}
              />
            }
          />
          <Action
            title="Delete Note"
            icon={Icon.Trash}
            style={Action.Style.Destructive}
            shortcut={{ modifiers: ["cmd"], key: "backspace" }}
            onAction={handleDelete}
          />
        </ActionPanel>
      }
    />
  );
}
