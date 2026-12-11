import { useEffect, useState } from "react";
import { Action, ActionPanel, Clipboard, Form, Icon, showToast, Toast, useNavigation } from "@raycast/api";
import { detectLinkType, getDefaultLinkTitle, looksLikeUrl } from "../utils/link-types";
import { addPin, PinItem, PinKind, SpacePinsStore, updatePin } from "../utils/storage";

interface PinFormProps {
  spaceUUID: string;
  spaceLabel: string;
  existing?: PinItem;
  onSaved?: (store: SpacePinsStore) => void;
  closeOnSubmit?: boolean;
}

export function PinForm({
  spaceUUID,
  spaceLabel,
  existing,
  onSaved,
  closeOnSubmit = false,
}: PinFormProps) {
  const { pop } = useNavigation();
  const [title, setTitle] = useState<string>(existing?.title ?? "");
  const [content, setContent] = useState<string>(existing?.content ?? "");
  const [contentError, setContentError] = useState<string | undefined>();

  useEffect(() => {
    if (existing) return;
    let cancelled = false;
    Clipboard.readText()
      .then((clip) => {
        if (cancelled || !clip) return;
        const trimmed = clip.trim();
        if (looksLikeUrl(trimmed)) {
          setContent((prev) => (prev ? prev : trimmed));
        }
      })
      .catch(() => {
        // Ignore clipboard errors.
      });
    return () => {
      cancelled = true;
    };
  }, [existing]);

  const trimmedContent = content.trim();
  const detectedKind: PinKind = looksLikeUrl(trimmedContent) ? "link" : "note";
  const linkPreview = detectedKind === "link" && trimmedContent ? detectLinkType(trimmedContent) : undefined;

  const titlePlaceholder =
    detectedKind === "link" && trimmedContent
      ? `Optional (defaults to "${getDefaultLinkTitle(trimmedContent)}")`
      : trimmedContent
        ? "Optional (defaults to first line)"
        : "Optional display name";

  async function handleSubmit() {
    if (!trimmedContent) {
      setContentError("Enter a URL or note");
      return;
    }

    const kind: PinKind = looksLikeUrl(trimmedContent) ? "link" : "note";
    const updated = existing
      ? updatePin(spaceUUID, existing.id, { kind, title, content: trimmedContent })
      : addPin(spaceUUID, { kind, title, content: trimmedContent });

    onSaved?.(updated);

    await showToast({
      style: Toast.Style.Success,
      title: existing ? "Pin updated" : `Pinned to ${spaceLabel}`,
    });

    if (!closeOnSubmit) {
      pop();
    }
  }

  return (
    <Form
      navigationTitle={existing ? `Edit Pin · ${spaceLabel}` : `Pin to ${spaceLabel}`}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title={existing ? "Save Changes" : "Pin to Space"}
            icon={Icon.Pin}
            onSubmit={handleSubmit}
          />
        </ActionPanel>
      }
    >
      <Form.TextArea
        id="content"
        title="Link or Note"
        placeholder="Paste a URL (https://..., slack://...) or type a note..."
        value={content}
        error={contentError}
        onChange={(value) => {
          setContent(value);
          if (contentError) setContentError(undefined);
        }}
      />

      <Form.TextField
        id="title"
        title="Display Name"
        placeholder={titlePlaceholder}
        value={title}
        onChange={setTitle}
      />

      {trimmedContent ? (
        <Form.Description
          title="Detected"
          text={linkPreview ? `${linkPreview.label} link` : "Note"}
        />
      ) : null}
    </Form>
  );
}
