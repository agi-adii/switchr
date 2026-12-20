"use client";

import { ToolJsonLd } from "@/components/seo/json-ld";
import { ToolSeoContent } from "@/components/seo/tool-seo-content";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { GlassPillTabs } from "@/components/ui/glass-pill-tabs";
import {
  jsonToCsv,
  csvToJson,
  jsonToXml,
  xmlToJson,
  jsonToTsv,
  jsonToSql,
  jsonToHtmlTable,
} from "@/lib/converters/data-converter";
import { FileCode, Download, Eye, UploadCloud, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { saveHistoryItem } from "@/lib/history-store";
import { downloadBlob } from "@/lib/utils";


const DATA_HOW_TO_STEPS = [
  {
    name: "Paste or Upload Data",
    text: "Upload your .json, .csv, or .xml data file or paste raw text records into the source editor.",
  },
  {
    name: "Select Target Data Format",
    text: "Choose CSV for Excel spreadsheets, JSON for REST APIs, or XML for legacy database schemas.",
  },
  {
    name: "Download Formatted Dataset",
    text: "Inspect the live parsed table preview and download your clean, formatted data file immediately.",
  },
];

const DATA_FAQS = [
  {
    question: "Can I convert JSON with nested objects to CSV?",
    answer: "Yes! Switchr scans all objects in your JSON dataset to build a comprehensive header list, serializing nested objects and arrays cleanly without corrupting CSV row alignment.",
  },
  {
    question: "Does the CSV parser handle commas, quotes, and newlines inside cells?",
    answer: "Yes. Our parser strictly adheres to RFC 4180 specifications, correctly handling escaped delimiters, quotation marks, and multiline text.",
  },
  {
    question: "Is confidential customer data or financial records safe?",
    answer: "100% confidential. All parsing and formatting execute strictly inside your local browser memory. Zero bytes are ever transmitted over the network.",
  },
  {
    question: "Can I convert large datasets with thousands of rows?",
    answer: "Yes! Modern JavaScript engines parse tens of thousands of rows in milliseconds using your local device memory.",
  },
  {
    question: "Is this data converter free with no row caps?",
    answer: "Yes, 100% free with no row limits, credit paywalls, or account registrations.",
  },
];

function DataQuerySync({
  onSync,
}: {
  onSync: (from: "json" | "csv" | "xml", to: string) => void;
}) {
  const searchParams = useSearchParams();
  const onSyncRef = useRef(onSync);
  useEffect(() => {
    onSyncRef.current = onSync;
  });
  const queryKey = searchParams.toString();

  useEffect(() => {
    const from = searchParams.get("from")?.toLowerCase();
    const to = searchParams.get("to")?.toLowerCase();
    if (from === "json" || from === "csv" || from === "xml") {
      const defaultTo = from === "json" ? "csv" : "json";
      onSyncRef.current(from, to || defaultTo);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);
  return null;
}

export default function DataConverterPage() {
  const [activeTab, setActiveTab] = useState<"json" | "csv" | "xml">("json");
  const [targetFormat, setTargetFormat] = useState<string>("csv");
  const [inputText, setInputText] = useState("");
  const [outputText, setOutputText] = useState("");
  const [previewRows, setPreviewRows] = useState<any[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      const text = await f.text();
      setInputText(text);
      setOutputText("");
      setPreviewRows([]);
      toast.success(`Loaded ${f.name}`);
    }
  };

  const handleConvert = () => {
    if (!inputText.trim()) {
      toast.warning("Please enter or upload data first");
      return;
    }
    setIsProcessing(true);

    try {
      let result = "";
      let parsedPreview: any[] = [];
      // Strip a UTF-8 BOM (common in files saved on Windows) before raw JSON.parse calls
      const jsonText = inputText.replace(/^\uFEFF/, "");

      const toPreviewArray = (val: any): any[] => {
        if (Array.isArray(val)) return val;
        if (val && typeof val === "object") return [val];
        return [];
      };

      const normalizeInputToRows = (): any[] => {
        if (activeTab === "json") {
          return toPreviewArray(JSON.parse(jsonText));
        }
        if (activeTab === "csv") {
          return toPreviewArray(csvToJson(inputText));
        }
        const parsed = xmlToJson(inputText);
        const rootVal = parsed && typeof parsed === "object" ? Object.values(parsed)[0] : parsed;
        const inner =
          rootVal && typeof rootVal === "object" && !Array.isArray(rootVal) && Object.keys(rootVal).length === 1
            ? Object.values(rootVal)[0]
            : rootVal;
        return toPreviewArray(inner);
      };

      if (targetFormat === "tsv") {
        const rows = normalizeInputToRows();
        result = jsonToTsv(JSON.stringify(rows));
        parsedPreview = rows;
      } else if (targetFormat === "sql") {
        const rows = normalizeInputToRows();
        result = jsonToSql(JSON.stringify(rows));
        parsedPreview = rows;
      } else if (targetFormat === "html") {
        const rows = normalizeInputToRows();
        result = jsonToHtmlTable(JSON.stringify(rows));
        parsedPreview = rows;
      } else if (activeTab === "json" && targetFormat === "csv") {
        result = jsonToCsv(inputText);
        parsedPreview = toPreviewArray(JSON.parse(jsonText));
      } else if (activeTab === "json" && targetFormat === "xml") {
        result = jsonToXml(inputText);
        parsedPreview = toPreviewArray(JSON.parse(jsonText));
      } else if (activeTab === "csv" && targetFormat === "json") {
        const parsed = csvToJson(inputText);
        result = JSON.stringify(parsed, null, 2);
        parsedPreview = toPreviewArray(parsed);
      } else if (activeTab === "csv" && targetFormat === "xml") {
        const parsed = csvToJson(inputText);
        result = jsonToXml(JSON.stringify(parsed), "records");
        parsedPreview = toPreviewArray(parsed);
      } else if (activeTab === "xml" && targetFormat === "json") {
        const parsed = xmlToJson(inputText);
        result = JSON.stringify(parsed, null, 2);
        parsedPreview = toPreviewArray(parsed);
      } else if (activeTab === "xml" && targetFormat === "csv") {
        const parsed = xmlToJson(inputText);
        const rootVal = parsed && typeof parsed === "object" ? Object.values(parsed)[0] : parsed;
        const inner =
          rootVal && typeof rootVal === "object" && !Array.isArray(rootVal) && Object.keys(rootVal).length === 1
            ? Object.values(rootVal)[0]
            : rootVal;
        const rows = toPreviewArray(inner);
        result = jsonToCsv(JSON.stringify(rows));
        parsedPreview = rows;
      } else {
        result = inputText;
      }

      setPreviewRows(parsedPreview);

      setOutputText(result);
      saveHistoryItem({
        fileName: `data-export.${targetFormat}`,
        fromFormat: activeTab,
        toFormat: targetFormat,
        originalSize: new Blob([inputText]).size,
        convertedSize: new Blob([result]).size,
        category: "data",
      });
      toast.success(`Converted ${activeTab.toUpperCase()} to ${targetFormat.toUpperCase()}!`);
    } catch (err: any) {
      toast.error(err.message || "Failed to parse data");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!outputText) return;
    const mimeMap: Record<string, string> = {
      json: "application/json",
      csv: "text/csv",
      xml: "application/xml",
      tsv: "text/tab-separated-values",
      sql: "application/sql",
      html: "text/html",
    };
    const mime = mimeMap[targetFormat] || "text/plain";
    downloadBlob(new Blob([outputText], { type: mime }), `switchr-data.${targetFormat}`);
  };

  return (
    <div className="w-full max-w-4xl mx-auto py-8 px-4 sm:px-6">
      <Suspense fallback={null}>
        <DataQuerySync
          onSync={(from, to) => {
            setActiveTab(from);
            setTargetFormat(to);
          }}
        />
      </Suspense>
      <Breadcrumbs items={[{ label: "Convert", href: "/convert" }, { label: "Data" }]} />

      <div className="text-center space-y-2 mb-8">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          Structured Data Converter
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-lg mx-auto">
          Convert between JSON, CSV, and XML with instant validation and table preview.
        </p>

        {/* Glassmorphic Pill Tab Switcher */}
        <div className="mt-6 flex justify-center">
          <GlassPillTabs
            activeTab={activeTab}
            onChange={(tabId) => {
              setActiveTab(tabId as "json" | "csv" | "xml");
              setTargetFormat(tabId === "json" ? "csv" : "json");
              setOutputText("");
              setPreviewRows([]);
            }}
            layoutId="convertDataTab"
            tabs={[
              { id: "json", label: "JSON Data" },
              { id: "csv", label: "CSV Spreadsheet" },
              { id: "xml", label: "XML Markup" },
            ]}
          />
        </div>
      </div>

      <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span>Target Output:</span>
            <select
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value)}
              className="bg-muted px-3 py-1.5 rounded-lg border border-border text-foreground font-mono text-xs uppercase"
            >
              {activeTab === "json" && (
                <>
                  <option value="csv">CSV Spreadsheet</option>
                  <option value="xml">XML Document</option>
                  <option value="tsv">TSV Tab-Separated</option>
                  <option value="sql">SQL INSERT Script</option>
                  <option value="html">HTML Table</option>
                </>
              )}
              {activeTab === "csv" && (
                <>
                  <option value="json">JSON Array</option>
                  <option value="xml">XML Document</option>
                  <option value="tsv">TSV Tab-Separated</option>
                  <option value="sql">SQL INSERT Script</option>
                  <option value="html">HTML Table</option>
                </>
              )}
              {activeTab === "xml" && (
                <>
                  <option value="json">JSON Object</option>
                  <option value="csv">CSV Spreadsheet</option>
                  <option value="tsv">TSV Tab-Separated</option>
                  <option value="sql">SQL INSERT Script</option>
                  <option value="html">HTML Table</option>
                </>
              )}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 px-3 py-2 bg-muted hover:bg-muted/80 text-foreground text-xs font-semibold rounded-xl border border-border cursor-pointer transition-colors">
              <UploadCloud className="w-3.5 h-3.5" />
              Upload File
              <input type="file" onChange={handleFileUpload} className="hidden" />
            </label>

            <button
              onClick={handleConvert}
              disabled={isProcessing}
              className="py-2 px-5 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider rounded-xl hover:bg-primary/90 transition-all shadow-sm"
            >
              Convert Data
            </button>

            {outputText && (
              <button
                onClick={handleDownload}
                className="flex items-center gap-1.5 py-2 px-4 bg-green-600 hover:bg-green-700 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            )}
          </div>
        </div>

        {/* Textareas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">
              Input {activeTab.toUpperCase()}
            </label>
            <textarea
              rows={11}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Paste or type ${activeTab.toUpperCase()} data here...`}
              className="w-full bg-muted/30 border border-border rounded-xl p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">
              Output {targetFormat.toUpperCase()}
            </label>
            <textarea
              readOnly
              rows={11}
              value={outputText || "(Converted output will appear here)"}
              className="w-full bg-muted/30 border border-border rounded-xl p-3 text-xs font-mono focus:outline-none text-muted-foreground"
            />
          </div>
        </div>

        {/* Live Table Preview */}
        {previewRows.length > 0 && typeof previewRows[0] === "object" && (
          <div className="pt-4 border-t border-border space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <Eye className="w-4 h-4 text-primary" />
              <span>Parsed Table Preview ({previewRows.length} rows)</span>
            </div>
            <div className="max-h-56 overflow-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-muted text-foreground font-semibold sticky top-0">
                  <tr>
                    {Object.keys(previewRows[0]).map((col) => (
                      <th key={col} className="p-2 border-b border-border font-mono text-[11px]">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {previewRows.slice(0, 15).map((row, i) => (
                    <tr key={i} className="hover:bg-muted/30">
                      {Object.values(row).map((val: any, j) => (
                        <td key={j} className="p-2 text-muted-foreground text-[11px] font-mono">
                          {typeof val === "object" ? JSON.stringify(val) : String(val)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ── Search Engine Rich Snippet JSON-LD & High-Authority SEO Content ── */}
      <ToolJsonLd
        name="Free Online Data Converter"
        description="Convert structured data formats between JSON, CSV, and XML in your browser with RFC 4180 parsing and 100% privacy."
        url="/convert/data"
        category="DeveloperApplication"
        features={[
          "JSON to CSV table transformation",
          "CSV to JSON object array serialization",
          "XML to JSON and JSON to XML conversion",
          "RFC 4180 compliant escaping",
          "Interactive live table preview",
          "100% In-Browser execution with zero server uploads",
        ]}
        howTo={DATA_HOW_TO_STEPS}
        faqs={DATA_FAQS}
        breadcrumbs={[
          { name: "Home", url: "/" },
          { name: "Convert", url: "/convert" },
          { name: "Data", url: "/convert/data" },
        ]}
      />

      <ToolSeoContent
        toolName="Switchr Data Converter"
        badge="100% In-Browser & Private"
        heading="Free Online Data Converter – JSON to CSV, CSV to JSON & XML"
        subheading="Transform structured datasets and spreadsheet tables in seconds with RFC 4180 compliance and zero data leaks."
        overviewParagraphs={[
          "Switchr's Data Converter is built for developers, analysts, and business professionals who need to convert datasets between hierarchical and tabular formats. Convert complex JSON API payloads into spreadsheet-ready CSV tables for Excel or transform spreadsheet exports into clean JSON object arrays.",
          "Because every record is parsed locally in your browser sandbox, proprietary customer databases, revenue logs, and sensitive API payloads never touch any external server. Enjoy instantaneous data manipulation with zero size quotas and total privacy.",
        ]}
        steps={DATA_HOW_TO_STEPS}
        faqs={DATA_FAQS}
        relatedLinks={[
          { label: "Convert JSON to CSV", href: "/convert/json-to-csv", desc: "Turn API responses into Excel tables.", badge: "Popular" },
          { label: "Convert CSV to JSON", href: "/convert/csv-to-json", desc: "Serialize spreadsheet tables to JSON arrays.", badge: "Dev" },
          { label: "Document Converter", href: "/convert/documents", desc: "Convert Word, PowerPoint, and text files." },
          { label: "PDF Tools Suite", href: "/pdf-tools", desc: "Merge, split, protect, and compress PDFs." },
          { label: "Archive Studio", href: "/tools/archive", desc: "Extract and create ZIP archives." },
          { label: "All Tools", href: "/tools", desc: "Browse all free client-side utilities." },
        ]}
      />
    </div>
  );
}
