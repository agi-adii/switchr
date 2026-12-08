import { ImageResponse } from "next/og";

export const alt = "Switchr - Free Online File Converter, PDF Suite & AI Photo Enhancer";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#EEF1F6",
          padding: "48px",
          fontFamily: "sans-serif",
          color: "#181A20",
        }}
      >
        <div
          style={{
            height: "100%",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#FFFFFF",
            border: "2px solid #E2E8F0",
            borderRadius: "28px",
            padding: "56px 64px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "14px",
                  backgroundColor: "#EE5448",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 9H18L14 5M20 15H6L10 19"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <span style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "-0.8px", color: "#181A20" }}>
                SwitchRX
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "8px 18px",
                borderRadius: "999px",
                backgroundColor: "#181A20",
                color: "#FFFFFF",
                fontSize: "15px",
                fontWeight: 700,
              }}
            >
              switchrsite.xyz • FREE &amp; 100% PRIVATE
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "980px" }}>
            <h1
              style={{
                fontSize: "58px",
                fontWeight: 800,
                lineHeight: 1.12,
                letterSpacing: "-1.5px",
                color: "#181A20",
                margin: 0,
              }}
            >
              Every Tool You Need to Convert, Compress &amp; Edit Files
            </h1>
            <p
              style={{
                fontSize: "24px",
                color: "#475569",
                lineHeight: 1.4,
                margin: 0,
              }}
            >
              Merge, split &amp; protect PDFs, convert HEIC/WebP/video/audio, and upscale photos to 4K—100% locally in your browser.
            </p>
          </div>

          <div style={{ display: "flex", gap: "18px", fontSize: "16px", fontWeight: 700 }}>
            <div
              style={{
                display: "flex",
                padding: "10px 18px",
                borderRadius: "12px",
                backgroundColor: "#ECFDF5",
                color: "#047857",
              }}
            >
              0 Bytes Uploaded
            </div>
            <div
              style={{
                display: "flex",
                padding: "10px 18px",
                borderRadius: "12px",
                backgroundColor: "#FEF2F2",
                color: "#EE5448",
              }}
            >
              100+ WebAssembly Tools
            </div>
            <div
              style={{
                display: "flex",
                padding: "10px 18px",
                borderRadius: "12px",
                backgroundColor: "#EFF6FF",
                color: "#1D4ED8",
              }}
            >
              29+ File Formats • Offline PWA
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
