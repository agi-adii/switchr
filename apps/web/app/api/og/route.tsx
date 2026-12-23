import type { NextRequest } from "next/server";
import { DEFAULT_SHARE_TEXT, shareImage } from "@/lib/share-image";

export function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  return shareImage(
    (searchParams.get("title") || DEFAULT_SHARE_TEXT.title).slice(0, 120),
    (searchParams.get("subtitle") || DEFAULT_SHARE_TEXT.subtitle).slice(0, 160)
  );
}
