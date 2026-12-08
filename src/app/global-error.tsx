"use client";

/**
 * Shown only when the root layout itself fails, so none of the app's styles or theme are loaded:
 * everything here is inline, and it follows the device's light or dark setting.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          colorScheme: "light dark",
          textAlign: "center",
          padding: "1rem",
        }}
      >
        <title>Something went wrong · OneJoy</title>
        <div>
          <h1 style={{ fontSize: "2rem", margin: 0 }}>Something went wrong</h1>
          <p style={{ opacity: 0.7 }}>Sorry about that. Try again, or come back a little later.</p>
          <button
            onClick={() => retry()}
            style={{
              marginTop: "1rem",
              minHeight: 44,
              padding: "0.5rem 1.5rem",
              border: 0,
              borderRadius: 12,
              background: "#fbe106",
              color: "#14213d",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
