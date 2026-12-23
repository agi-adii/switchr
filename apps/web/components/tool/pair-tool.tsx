"use client";

import { useState, type ReactNode } from "react";
import { ConvertFields, PageRangeField } from "@/components/tool/convert-fields";
import { CheckField, ChoiceField, PasswordField, SliderField } from "@/components/tool/fields";
import { ToolWorkspace, type WorkspaceProps } from "@/components/tool/workspace";
import { DEFAULT_ACTION_OPTIONS, DEFAULT_CONVERT_OPTIONS, UNTITLED, runPair } from "@/lib/convert";

/** The tool on a /convert/<slug> page. */

type Setup = Pick<WorkspaceProps, "mode" | "actionLabel" | "busyLabel"> &
  Partial<Pick<WorkspaceProps, "noun" | "sortable" | "minFiles" | "shrinks" | "againLabel" | "paste">>;

const PICTURES_TO_PDF: Setup = {
  mode: "combine",
  sortable: true,
  actionLabel: "Create PDF",
  busyLabel: "Creating your PDF",
  againLabel: "Create another",
};

const fileName = (title: string) => title.replace(/[\\/:*?"<>|]+/g, " ").trim() || UNTITLED;

const SETUPS: Record<string, Setup> = {
  "merge-pdf": {
    mode: "combine",
    sortable: true,
    minFiles: 2,
    actionLabel: "Merge PDFs",
    busyLabel: "Merging your PDFs",
    againLabel: "Merge more PDFs",
  },
  "split-pdf": { mode: "one", actionLabel: "Split PDF", busyLabel: "Splitting your PDF", againLabel: "Split another" },
  "compress-pdf": {
    mode: "batch",
    shrinks: true,
    actionLabel: "Compress PDF",
    busyLabel: "Making your PDF smaller",
    againLabel: "Compress another",
  },
  "protect-pdf": {
    mode: "batch",
    actionLabel: "Protect PDF",
    busyLabel: "Locking your PDF",
    againLabel: "Protect another",
  },
  "unlock-pdf": {
    mode: "batch",
    actionLabel: "Unlock PDF",
    busyLabel: "Unlocking your PDF",
    againLabel: "Unlock another",
  },
  "jpg-to-pdf": PICTURES_TO_PDF,
  "png-to-pdf": PICTURES_TO_PDF,
  "webp-to-pdf": PICTURES_TO_PDF,
  "heic-to-pdf": { ...PICTURES_TO_PDF, noun: "HEIC photos" },
  "svg-to-pdf": PICTURES_TO_PDF,
  "text-to-pdf": {
    mode: "batch",
    noun: "text files",
    actionLabel: "Create PDF",
    busyLabel: "Creating your PDF",
    againLabel: "Create another",
    paste: {
      label: "Or type or paste your text",
      placeholder: "Your text…",
      titleLabel: "Title (optional)",
      action: "Create PDF",
      runNow: true,
      toFile: (text, title) => new File([text], `${fileName(title)}.txt`, { type: "text/plain" }),
    },
  },
  "video-to-gif": {
    mode: "batch",
    noun: "video",
    actionLabel: "Create GIF",
    busyLabel: "Creating your GIF",
    againLabel: "Create another",
  },
  "create-zip": {
    mode: "combine",
    noun: "files",
    actionLabel: "Create ZIP",
    busyLabel: "Packing your files",
    againLabel: "Create another",
  },
  "extract-zip": {
    mode: "one",
    noun: "ZIP file",
    actionLabel: "Extract files",
    busyLabel: "Opening your ZIP",
    againLabel: "Open another ZIP",
  },
};

/** Tools that work straight away, with nothing to set. */
const NO_OPTIONS = new Set(["merge-pdf", "create-zip", "extract-zip", "text-to-pdf"]);
const OWN_OPTIONS = new Set(["split-pdf", "compress-pdf", "protect-pdf", "unlock-pdf", "video-to-gif"]);

const CONVERT: Setup = { mode: "batch", actionLabel: "Convert", busyLabel: "Converting" };

export function PairTool({
  slug,
  fromFormat,
  accept,
  defaultTarget,
  targets,
}: {
  slug: string;
  fromFormat: string;
  accept: string;
  defaultTarget: string;
  targets: string[];
}) {
  const setup = SETUPS[slug] ?? CONVERT;
  const [target, setTarget] = useState(defaultTarget);
  const [convert, setConvert] = useState(DEFAULT_CONVERT_OPTIONS);
  const [action, setAction] = useState(DEFAULT_ACTION_OPTIONS);

  const hasOptions = !NO_OPTIONS.has(slug) && (OWN_OPTIONS.has(slug) || targets.length > 1);
  const fields = (files: File[]): ReactNode => {
    switch (slug) {
      case "split-pdf":
        return (
          <PageRangeField
            range={action.splitRange}
            onChange={(splitRange) => setAction({ ...action, splitRange })}
            allLabel="Every page as its own PDF"
            someLabel="Choose pages to keep"
          />
        );
      case "compress-pdf":
        return (
          <>
            <ChoiceField
              label="How to shrink it"
              value={action.compress.mode}
              choices={[
                { value: "keep-text", label: "Keep text selectable", hint: "Pages look the same" },
                { value: "smallest", label: "Smallest file", hint: "Pages become pictures" },
              ]}
              onChange={(mode) => setAction({ ...action, compress: { ...action.compress, mode } })}
            />
            {action.compress.mode === "smallest" && (
              <SliderField
                label="Picture quality"
                low="Smaller file"
                high="Clearer pages"
                min={30}
                max={90}
                value={Math.round(action.compress.quality * 100)}
                onChange={(value) => setAction({ ...action, compress: { ...action.compress, quality: value / 100 } })}
              />
            )}
          </>
        );
      case "protect-pdf":
        return (
          <>
            <PasswordField
              isNew
              label="New password"
              hint="Write it down. If it's lost, nobody can open the file, including us."
              value={action.password}
              onChange={(password) => setAction({ ...action, password })}
            />
            <div>
              <CheckField
                label="Allow printing"
                checked={action.allowPrint}
                onChange={(allowPrint) => setAction({ ...action, allowPrint })}
              />
              <CheckField
                label="Allow copying text"
                checked={action.allowCopy}
                onChange={(allowCopy) => setAction({ ...action, allowCopy })}
              />
            </div>
          </>
        );
      case "unlock-pdf":
        return (
          <PasswordField
            label="Current password"
            hint="Leave empty if the PDF opens without one but blocks printing or copying."
            value={action.password}
            onChange={(password) => setAction({ ...action, password })}
          />
        );
      default:
        return (
          <ConvertFields
            files={files}
            targets={targets}
            target={target}
            onTarget={setTarget}
            options={convert}
            onOptions={setConvert}
          />
        );
    }
  };

  return (
    <ToolWorkspace
      href={`/convert/${slug}`}
      accept={accept}
      noun={setup.noun ?? (fromFormat === "PDF" ? (setup.mode === "one" ? "PDF" : "PDFs") : `${fromFormat} files`)}
      {...setup}
      options={hasOptions ? fields : undefined}
      run={(files, job) => runPair(slug, files, target, { ...convert, ...action }, job)}
    />
  );
}
