import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Sabuji — The intelligent Growth OS for Modern Brands";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0f0a1e 0%, #1a1145 40%, #0f0a1e 100%)",
          fontFamily: "system-ui, -apple-system, sans-serif",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Glow circle */}
        <div
          style={{
            position: "absolute",
            width: 500,
            height: 500,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(108,71,255,0.25) 0%, transparent 70%)",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
          }}
        />
        {/* Logo mark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 80,
            height: 80,
            borderRadius: 20,
            background: "linear-gradient(135deg, #6c47ff, #00e5a0)",
            marginBottom: 28,
            fontSize: 36,
            fontWeight: 800,
            color: "#fff",
            letterSpacing: -1,
          }}
        >
          Sj
        </div>
        {/* Title */}
        <div
          style={{
            fontSize: 52,
            fontWeight: 800,
            color: "#ffffff",
            letterSpacing: -2,
            lineHeight: 1.15,
            textAlign: "center",
            maxWidth: 900,
            marginBottom: 16,
          }}
        >
          The intelligent Growth OS
        </div>
        <div
          style={{
            fontSize: 52,
            fontWeight: 800,
            letterSpacing: -2,
            lineHeight: 1.15,
            textAlign: "center",
            background: "linear-gradient(90deg, #6c47ff, #00e5a0)",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          for Modern Brands
        </div>
        {/* Subtitle */}
        <div
          style={{
            fontSize: 22,
            color: "#9ca3af",
            marginTop: 24,
            textAlign: "center",
            maxWidth: 700,
            lineHeight: 1.5,
          }}
        >
          Pulse scoring · AI strategy · 8-language content studio · Competitor intelligence
        </div>
        {/* Bottom bar */}
        <div
          style={{
            position: "absolute",
            bottom: 32,
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 16,
            color: "#6b7280",
          }}
        >
          <span style={{ fontWeight: 700, color: "#a896ff" }}>sabujipro.com</span>
          <span>·</span>
          <span>Free to start</span>
          <span>·</span>
          <span>No credit card required</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
