import { useEffect, useState } from "react";
import { Form, popToRoot, showToast, Toast } from "@raycast/api";
import { PinForm } from "./components/PinForm";
import { formatSpaceTitle, getCurrentSpaceInfo, SpaceInfo } from "./utils/spaces";
import { loadStore } from "./utils/storage";

export default function Command() {
  const [spaceInfo, setSpaceInfo] = useState<SpaceInfo | null>(null);
  const [spaceLabel, setSpaceLabel] = useState<string>("Current Space");

  useEffect(() => {
    let cancelled = false;
    getCurrentSpaceInfo()
      .then((info) => {
        if (cancelled) return;
        const store = loadStore();
        const label = formatSpaceTitle(store.spaces[info.activeSpaceUUID]?.name, info.activeSpaceIndex);
        setSpaceInfo(info);
        setSpaceLabel(label);
      })
      .catch((error) => {
        showToast({
          style: Toast.Style.Failure,
          title: "Failed to detect current Space",
          message: String(error),
        });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!spaceInfo) {
    return <Form isLoading={true} />;
  }

  return (
    <PinForm
      spaceUUID={spaceInfo.activeSpaceUUID}
      spaceLabel={spaceLabel}
      closeOnSubmit={true}
      onSaved={() => {
        void popToRoot();
      }}
    />
  );
}
