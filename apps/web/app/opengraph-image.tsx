import { DEFAULT_SHARE_TEXT, SHARE_IMAGE_SIZE, shareImage } from "@/lib/share-image";

export const alt = "Switchr - free file tools that run in your browser";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareImage(DEFAULT_SHARE_TEXT.title, DEFAULT_SHARE_TEXT.subtitle);
}
