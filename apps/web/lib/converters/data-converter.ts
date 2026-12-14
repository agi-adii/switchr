export function jsonToCsv(jsonStr: string): string {
  let data: any;
  try {
    data = JSON.parse(jsonStr);
  } catch {
    throw new Error("Invalid JSON format. Please provide valid JSON.");
  }

  const items = Array.isArray(data) ? data : [data];
  if (items.length === 0) return "";

  // Extract unique headers across all objects
  const headersSet = new Set<string>();
  items.forEach((item) => {
    if (typeof item === "object" && item !== null) {
      Object.keys(item).forEach((key) => headersSet.add(key));
    }
  });

  const headers = Array.from(headersSet);
  if (headers.length === 0) {
    return "Value\n" + items.map((i) => `"${String(i).replace(/"/g, '""')}"`).join("\n");
  }

  const escapeCsv = (val: any): string => {
    if (val === null || val === undefined) return "";
    const str = typeof val === "object" ? JSON.stringify(val) : String(val);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvRows: string[] = [];
  csvRows.push(headers.map(escapeCsv).join(","));

  for (const item of items) {
    const row = headers.map((header) => {
      const val = typeof item === "object" && item !== null ? item[header] : "";
      return escapeCsv(val);
    });
    csvRows.push(row.join(","));
  }

  return csvRows.join("\n");
}

export function csvToJson(csvStr: string): any[] {
  const lines = csvStr.trim().split(/\r?\n/);
  if (lines.length < 1) return [];

  // Parse CSV line handling quotes
  const parseLine = (text: string): string[] => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"') {
        if (inQuotes && text[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = parseLine(lines[0]);
  const rows: any[] = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const values = parseLine(lines[i]);
    const obj: Record<string, any> = {};

    headers.forEach((header, index) => {
      let val: any = values[index] ?? "";
      // Type coercion for numbers
      if (val !== "" && !isNaN(Number(val))) {
        val = Number(val);
      } else if (val.toLowerCase() === "true") {
        val = true;
      } else if (val.toLowerCase() === "false") {
        val = false;
      }
      obj[header || `col_${index + 1}`] = val;
    });

    rows.push(obj);
  }

  return rows;
}

export function jsonToXml(jsonStr: string, rootElement = "root"): string {
  let data: any;
  try {
    data = JSON.parse(jsonStr);
  } catch {
    throw new Error("Invalid JSON format. Please provide valid JSON.");
  }

  const sanitizeTag = (raw: string): string => {
    const cleaned = String(raw || "item")
      .trim()
      .replace(/[^a-zA-Z0-9_.-]/g, "_")
      .replace(/^([^a-zA-Z_])/, "_$1");
    return cleaned || "item";
  };

  const toXml = (obj: any, rawTagName: string, indent = ""): string => {
    const tagName = sanitizeTag(rawTagName);
    if (obj === null || obj === undefined) return `${indent}<${tagName}/>`;
    if (typeof obj !== "object") {
      const safe = String(obj)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      return `${indent}<${tagName}>${safe}</${tagName}>`;
    }

    if (Array.isArray(obj)) {
      if (obj.length === 0) return `${indent}<${tagName}/>`;
      return obj.map((item) => toXml(item, tagName, indent)).join("\n");
    }

    const keys = Object.keys(obj);
    if (keys.length === 0) return `${indent}<${tagName}/>`;
    const children = keys
      .map((key) => toXml(obj[key], key, `${indent}  `))
      .join("\n");
    return `${indent}<${tagName}>\n${children}\n${indent}</${tagName}>`;
  };

  const safeRoot = sanitizeTag(rootElement);
  if (Array.isArray(data)) {
    if (data.length === 0) {
      return `<?xml version="1.0" encoding="UTF-8"?>\n<${safeRoot}/>`;
    }
    const itemsXml = data.map((item) => toXml(item, "item", "  ")).join("\n");
    return `<?xml version="1.0" encoding="UTF-8"?>\n<${safeRoot}>\n${itemsXml}\n</${safeRoot}>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n${toXml(data, safeRoot)}`;
}

export function xmlToJson(xmlStr: string): any {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlStr, "application/xml");

  const parseError = xmlDoc.querySelector("parsererror");
  if (parseError) {
    throw new Error("Invalid XML document: " + parseError.textContent);
  }

  const nodeToObject = (node: Node): any => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.nodeValue?.trim() || "";
    }

    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element;
      const obj: Record<string, any> = {};

      if (element.attributes.length > 0) {
        obj["@attributes"] = {};
        for (let i = 0; i < element.attributes.length; i++) {
          const attr = element.attributes[i];
          obj["@attributes"][attr.name] = attr.value;
        }
      }

      const children = Array.from(element.childNodes).filter(
        (c) => c.nodeType === Node.ELEMENT_NODE || (c.nodeType === Node.TEXT_NODE && c.nodeValue?.trim())
      );

      if (children.length === 1 && children[0].nodeType === Node.TEXT_NODE) {
        const textVal = children[0].nodeValue?.trim() || "";
        return Object.keys(obj).length > 0 ? { ...obj, value: textVal } : textVal;
      }

      children.forEach((child) => {
        if (child.nodeType === Node.ELEMENT_NODE) {
          const childName = (child as Element).tagName;
          const childVal = nodeToObject(child);

          if (obj[childName]) {
            if (!Array.isArray(obj[childName])) {
              obj[childName] = [obj[childName]];
            }
            obj[childName].push(childVal);
          } else {
            obj[childName] = childVal;
          }
        }
      });

      return obj;
    }

    return null;
  };

  return { [xmlDoc.documentElement.tagName]: nodeToObject(xmlDoc.documentElement) };
}

export function jsonToTsv(jsonStr: string): string {
  let data: any;
  try {
    data = JSON.parse(jsonStr);
  } catch {
    throw new Error("Invalid JSON format. Please provide valid JSON.");
  }

  const items = Array.isArray(data) ? data : [data];
  if (items.length === 0) return "";

  const headersSet = new Set<string>();
  items.forEach((item) => {
    if (typeof item === "object" && item !== null) {
      Object.keys(item).forEach((k) => headersSet.add(k));
    }
  });
  const headers = Array.from(headersSet);
  if (headers.length === 0) {
    return "Value\n" + items.map((i) => String(i).replace(/[\t\r\n]+/g, " ")).join("\n");
  }

  const escTsv = (val: any): string => {
    if (val === null || val === undefined) return "";
    const str = typeof val === "object" ? JSON.stringify(val) : String(val);
    return str.replace(/\t/g, " ").replace(/\r?\n/g, " ");
  };

  return [
    headers.map(escTsv).join("\t"),
    ...items.map((item) =>
      headers
        .map((h) => escTsv(typeof item === "object" && item !== null ? item[h] : ""))
        .join("\t")
    ),
  ].join("\n");
}

export function jsonToSql(jsonStr: string, tableName = "records"): string {
  let data: any;
  try {
    data = JSON.parse(jsonStr);
  } catch {
    throw new Error("Invalid JSON format. Please provide valid JSON.");
  }

  const items = (Array.isArray(data) ? data : [data]).filter(
    (r) => r && typeof r === "object" && !Array.isArray(r)
  );
  if (items.length === 0) return `-- No object rows found to generate SQL INSERT statements`;

  const safeIdent = (name: string) =>
    `"${String(name || "col").replace(/"/g, '""')}"`;

  const headersSet = new Set<string>();
  items.forEach((item) => Object.keys(item).forEach((k) => headersSet.add(k)));
  const cols = Array.from(headersSet);
  if (cols.length === 0) return `-- No columns found`;

  const formatSqlValue = (val: any): string => {
    if (val === null || val === undefined) return "NULL";
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
    if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
    const str = typeof val === "object" ? JSON.stringify(val) : String(val);
    return `'${str.replace(/'/g, "''")}'`;
  };

  const colList = cols.map(safeIdent).join(", ");
  const valueTuples = items.map(
    (row) => `  (${cols.map((c) => formatSqlValue(row[c])).join(", ")})`
  );

  return `INSERT INTO ${safeIdent(tableName)} (${colList})\nVALUES\n${valueTuples.join(",\n")};`;
}

export function jsonToHtmlTable(jsonStr: string, title = "SwitchRX Data Export"): string {
  let data: any;
  try {
    data = JSON.parse(jsonStr);
  } catch {
    throw new Error("Invalid JSON format. Please provide valid JSON.");
  }

  const escHtml = (val: any): string =>
    String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const items = (Array.isArray(data) ? data : [data]).filter(
    (r) => r && typeof r === "object"
  );
  const headersSet = new Set<string>();
  items.forEach((item) => Object.keys(item).forEach((k) => headersSet.add(k)));
  const headers = Array.from(headersSet);

  const thead = headers.map((h) => `<th>${escHtml(h)}</th>`).join("");
  const tbody = items
    .map(
      (row) =>
        `<tr>${headers
          .map((h) => {
            const v = row[h];
            return `<td>${escHtml(typeof v === "object" && v !== null ? JSON.stringify(v) : v ?? "")}</td>`;
          })
          .join("")}</tr>`
    )
    .join("\n      ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escHtml(title)}</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; background: #EEF1F6; color: #181A20; padding: 32px 20px; margin: 0; }
    .card { max-width: 1100px; margin: 0 auto; background: #FFFFFF; border: 1px solid #DCE2EC; border-radius: 12px; padding: 24px; overflow-x: auto; }
    h1 { font-size: 18px; margin: 0 0 16px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #E2E8F0; }
    th { background: #F8FAFC; font-weight: 700; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${escHtml(title)} (${items.length} rows)</h1>
    <table>
      <thead><tr>${thead}</tr></thead>
      <tbody>
      ${tbody}
      </tbody>
    </table>
  </div>
</body>
</html>`;
}
