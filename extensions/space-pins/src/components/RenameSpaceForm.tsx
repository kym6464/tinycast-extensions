import { useState } from "react";
import { Action, ActionPanel, Form, Icon, showToast, Toast, useNavigation } from "@raycast/api";
import { renameSpace, SpacePinsStore } from "../utils/storage";

interface RenameSpaceFormProps {
  spaceUUID: string;
  desktopIndex: number;
  currentName?: string;
  onRenamed: (store: SpacePinsStore) => void;
}

export function RenameSpaceForm({ spaceUUID, desktopIndex, currentName, onRenamed }: RenameSpaceFormProps) {
  const { pop } = useNavigation();
  const [name, setName] = useState<string>(currentName ?? "");

  async function handleSubmit() {
    const updated = renameSpace(spaceUUID, name);
    onRenamed(updated);
    await showToast({
      style: Toast.Style.Success,
      title: name.trim() ? `Named Desktop ${desktopIndex} "${name.trim()}"` : `Cleared name for Desktop ${desktopIndex}`,
    });
    pop();
  }

  return (
    <Form
      navigationTitle={`Name Desktop ${desktopIndex}`}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Save Space Name" icon={Icon.Tag} onSubmit={handleSubmit} />
        </ActionPanel>
      }
    >
      <Form.TextField
        id="name"
        title="Space Name"
        placeholder={`e.g. Auth refactor (leave blank for "Desktop ${desktopIndex}")`}
        value={name}
        onChange={setName}
      />
    </Form>
  );
}
