import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const title =
      searchParams.get("title") ||
      "Free Online File Converter, PDF Tools & AI Upscaler";
    const subtitle =
      searchParams.get("subtitle") ||
      "100+ Client-Side WebAssembly Tools. Zero Cloud Uploads. 100% Free & Offline-Ready.";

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
            {/* Header Brand */}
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
                switchrsite.xyz • 100% FREE &amp; PRIVATE
              </div>
            </div>

            {/* Main Title & Subtitle */}
            <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "980px" }}>
              <h1
                style={{
                  fontSize: title.length > 42 ? "52px" : "60px",
                  fontWeight: 800,
                  lineHeight: 1.12,
                  letterSpacing: "-1.5px",
                  color: "#181A20",
                  margin: 0,
                }}
              >
                {title}
              </h1>
              <p
                style={{
                  fontSize: "24px",
                  color: "#475569",
                  lineHeight: 1.4,
                  margin: 0,
                }}
              >
                {subtitle}
              </p>
            </div>

            {/* Footer Badges */}
            <div style={{ display: "flex", gap: "18px", fontSize: "16px", fontWeight: 700 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "10px 18px",
                  borderRadius: "12px",
                  backgroundColor: "#ECFDF5",
                  color: "#047857",
                }}
              >
                Zero Server Uploads
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "10px 18px",
                  borderRadius: "12px",
                  backgroundColor: "#FEF2F2",
                  color: "#EE5448",
                }}
              >
                WebAssembly &amp; AI Accelerated
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "10px 18px",
                  borderRadius: "12px",
                  backgroundColor: "#EFF6FF",
                  color: "#1D4ED8",
                }}
              >
                100+ Tools • Offline PWA
              </div>
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
      }
    );
  } catch (e: any) {
    return new Response(`Failed to generate OG image: ${e.message}`, { status: 500 });
  }
}
