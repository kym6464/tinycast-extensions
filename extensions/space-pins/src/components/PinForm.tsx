import { useEffect, useState } from "react";
import { Action, ActionPanel, Clipboard, Form, Icon, showToast, Toast, useNavigation } from "@raycast/api";
import { detectLinkType, getDefaultLinkTitle, looksLikeUrl } from "../utils/link-types";
import { addPin, PinItem, PinKind, SpacePinsStore, updatePin } from "../utils/storage";

interface PinFormProps {
  spaceUUID: string;
  spaceLabel: string;
  existing?: PinItem;
  initialKind?: PinKind;
  onSaved?: (store: SpacePinsStore) => void;
  closeOnSubmit?: boolean;
}

export function PinForm({
  spaceUUID,
  spaceLabel,
  existing,
  initialKind,
  onSaved,
  closeOnSubmit = false,
}: PinFormProps) {
  const { pop } = useNavigation();
  const [kind, setKind] = useState<PinKind>(existing?.kind ?? initialKind ?? "link");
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
          setKind("link");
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

  const linkPreview = kind === "link" && content.trim() ? detectLinkType(content) : undefined;
  const titlePlaceholder =
    kind === "link" && content.trim()
      ? `Optional (defaults to "${getDefaultLinkTitle(content)}")`
      : kind === "note"
        ? "Optional (defaults to first line of note)"
        : "Optional display name";

  async function handleSubmit() {
    const trimmedContent = content.trim();
    if (!trimmedContent) {
      setContentError(kind === "link" ? "URL is required" : "Note text is required");
      return;
    }

    let normalizedContent = trimmedContent;
    if (kind === "link" && !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(normalizedContent)) {
      normalizedContent = `https://${normalizedContent}`;
    }

    const updated = existing
      ? updatePin(spaceUUID, existing.id, { kind, title, content: normalizedContent })
      : addPin(spaceUUID, { kind, title, content: normalizedContent });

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
      <Form.Dropdown
        id="kind"
        title="Type"
        value={kind}
        onChange={(value) => {
          setKind(value as PinKind);
          setContentError(undefined);
        }}
      >
        <Form.Dropdown.Item value="link" title="Link" icon={Icon.Link} />
        <Form.Dropdown.Item value="note" title="Note" icon={Icon.Document} />
      </Form.Dropdown>

      <Form.TextField
        id="title"
        title="Display Name"
        placeholder={titlePlaceholder}
        value={title}
        onChange={setTitle}
      />

      {kind === "link" ? (
        <Form.TextField
          id="content"
          title="URL"
          placeholder="https://... or slack://..."
          value={content}
          error={contentError}
          onChange={(value) => {
            setContent(value);
            if (contentError) setContentError(undefined);
          }}
        />
      ) : (
        <Form.TextArea
          id="content"
          title="Note"
          placeholder="Write context, commands, or markdown notes for this Space..."
          value={content}
          error={contentError}
          onChange={(value) => {
            setContent(value);
            if (contentError) setContentError(undefined);
          }}
        />
      )}

      {linkPreview ? (
        <Form.Description title="Detected Type" text={`${linkPreview.label} (icon auto-assigned)`} />
      ) : null}
    </Form>
  );
}
