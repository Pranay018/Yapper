import { ImageResponse } from "next/og";

// Social share preview, rendered once at build time (static).
export const alt = "Yapper: impromptu speaking practice with random topics and a timer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BARS = [18, 34, 52, 34, 18];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 96px",
          background: "linear-gradient(135deg, #f8fafc 0%, #f3efff 60%, #ede5ff 100%)",
          color: "#334155",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div
            style={{
              width: 112,
              height: 112,
              borderRadius: 28,
              background: "#6d5ba6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 9,
            }}
          >
            {BARS.map((h, i) => (
              <div key={i} style={{ width: 9, height: h, borderRadius: 9, background: "#ffffff" }} />
            ))}
          </div>
          <div style={{ fontSize: 88, fontWeight: 700, letterSpacing: -2 }}>Yapper</div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 44,
            fontSize: 68,
            lineHeight: 1.1,
            letterSpacing: -1.5,
          }}
        >
          <span>Think on your feet.</span>
          <span style={{ color: "#6d5ba6" }}>Speak with confidence.</span>
        </div>
        <div style={{ display: "flex", marginTop: 32, fontSize: 32, color: "#475569" }}>
          Random topics · speaking timer · free, no sign-up
        </div>
      </div>
    ),
    size,
  );
}
