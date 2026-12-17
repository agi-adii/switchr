import { type NextRequest } from "next/server";
import { handleTransferDownload } from "@/lib/transfer-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string; filename: string }> }
) {
  const { id } = await context.params;
  return handleTransferDownload(request, id, false);
}

export async function HEAD(
  request: NextRequest,
  context: { params: Promise<{ id: string; filename: string }> }
) {
  const { id } = await context.params;
  return handleTransferDownload(request, id, true);
}
