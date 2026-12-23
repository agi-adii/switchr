import { getAbsoluteUrl } from "@/lib/site-config";
import { TOOL_CATEGORIES, TOOLS_CATALOG } from "@/lib/tools-catalog";

export const dynamic = "force-static";

/** A plain summary for AI assistants, built from the tool list so it can't go out of date. */
export function GET() {
  const tools = TOOL_CATEGORIES.map(
    ({ id, label }) =>
      `## ${label}\n${TOOLS_CATALOG.filter((tool) => tool.categories[0] === id)
        .map((tool) => `- [${tool.title}](${getAbsoluteUrl(tool.href)}): ${tool.desc}`)
        .join("\n")}`
  );
  const text = `# Switchr

> Free file tools that run in the browser. Files are processed on the visitor's device and are not uploaded. The only exception is the optional "Send to phone" feature, which stores one finished file for 15 minutes after the visitor confirms. No account, watermark or daily limit. File size is limited by the device's memory.

${tools.join("\n\n")}

## About
- [About, engines used and how to check that nothing is uploaded](${getAbsoluteUrl("/about")})
- [Questions and answers](${getAbsoluteUrl("/faq")})
- [Privacy policy](${getAbsoluteUrl("/privacy")})
- [Terms](${getAbsoluteUrl("/terms")})
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
