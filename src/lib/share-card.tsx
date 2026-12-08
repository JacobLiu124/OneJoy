import { ImageResponse } from "next/og";

export const SHARE_CARD_SIZE = { width: 1200, height: 630 };

/** The link-preview card: white paper, navy ink, one stroke of highlighter yellow. Built at build time. */
export function shareCard() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "0 96px",
        background: "#ffffff",
        color: "#14213d",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <svg width="88" height="88" viewBox="0 0 24 24">
          <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z" fill="#14213d" />
        </svg>
        <div style={{ fontSize: 112, fontWeight: 700, letterSpacing: -2 }}>OneJoy</div>
      </div>
      <div style={{ display: "flex", marginTop: 40 }}>
        <div
          style={{
            fontSize: 56,
            padding: "4px 16px",
            background: "#fbe106",
            borderRadius: 8,
          }}
        >
          A Bible-reading companion
        </div>
      </div>
      <div style={{ fontSize: 34, marginTop: 36, opacity: 0.7 }}>
        Your Bible stays open. We&apos;ll keep you company.
      </div>
    </div>,
    SHARE_CARD_SIZE,
  );
}
