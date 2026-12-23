import { ImageResponse } from "next/og";

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

/** The picture shown when a link is shared. */
export function shareImage(title: string, subtitle: string): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#ffffff",
          borderBottom: "20px solid #ee5448",
          padding: "72px 80px",
          fontFamily: "sans-serif",
          color: "#181a20",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <svg width="72" height="72" viewBox="0 0 36 36" fill="none">
            <path d="M18 4C11.3726 4 6 9.37258 6 16H14C14 13.7909 15.7909 12 18 12H26V4H18Z" fill="#ee5448" />
            <path d="M18 32C24.6274 32 30 26.6274 30 20H22C22 22.2091 20.2091 24 18 24H10V32H18Z" fill="#23272f" />
            <rect x="6" y="16" width="12" height="5" rx="2.5" fill="#ee5448" />
            <rect x="18" y="15" width="12" height="5" rx="2.5" fill="#23272f" />
          </svg>
          <span style={{ fontSize: "44px", fontWeight: 700, letterSpacing: "-1px" }}>Switchr</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div style={{ fontSize: title.length > 42 ? "64px" : "78px", fontWeight: 700, lineHeight: 1.1, letterSpacing: "-2px" }}>
            {title}
          </div>
          <div style={{ fontSize: "34px", lineHeight: 1.35, color: "#4b5567" }}>{subtitle}</div>
        </div>
      </div>
    ),
    SHARE_IMAGE_SIZE
  );
}

export const DEFAULT_SHARE_TEXT = {
  title: "Convert, compress and protect files without uploading them",
  subtitle: "Free file tools that run in your browser",
};
