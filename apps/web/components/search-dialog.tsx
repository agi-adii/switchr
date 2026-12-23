"use client";

import { ToolSearch } from "@/components/tool-search";
import { Modal } from "@/components/ui/modal";

export function SearchDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Find a tool" onClose={onClose} className="max-w-xl sm:mt-24">
      <ToolSearch inline autoFocus onPick={onClose} />
    </Modal>
  );
}
