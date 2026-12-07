import LineSpiral from "./LineSpiral";

export default function LoadingScreen({ label = "Loading..." }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "#050505",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <div style={{ position: "absolute", inset: 0 }}>
        <LineSpiral
          colors={["#ffffff", "#e11d2e", "#ff3b4e"]}
          lines={5}
          layers={3}
          twist={1}
          speed={1}
          spin={0.2}
          streaks={0.6}
          glow={0.6}
          mouseInteraction={true}
          clickBurst={true}
        />
      </div>

      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "10px",
          padding: "16px 24px",
          borderRadius: "14px",
          background: "rgba(5, 5, 5, 0.72)",
          border: "1px solid rgba(225, 29, 46, 0.45)",
          backdropFilter: "blur(8px)",
          color: "#ffffff",
          textAlign: "center",
          pointerEvents: "none",
        }}
      >
        <span
          style={{
            fontSize: "13px",
            fontWeight: 600,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#ffffff",
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
}
