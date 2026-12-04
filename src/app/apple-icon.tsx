import { ImageResponse } from "next/og";

// iOS home-screen icon (PNG). Mirrors src/app/icon.svg.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const BARS = [28, 54, 80, 54, 28];

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#6d5ba6",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
        }}
      >
        {BARS.map((h, i) => (
          <div key={i} style={{ width: 14, height: h, borderRadius: 14, background: "#ffffff" }} />
        ))}
      </div>
    ),
    size,
  );
}
