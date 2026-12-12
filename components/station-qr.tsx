"use client"

import { useEffect, useRef, useState } from "react"
import QRCode from "qrcode"

export function StationQr({ token }: { token: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!canvas.current) return
    QRCode.toCanvas(canvas.current, token, {
      width: 290,
      margin: 3,
      errorCorrectionLevel: "M",
      color: { dark: "#111310", light: "#ffffff" },
    }).catch(() => setError(true))
  }, [token])
  return error ? (
    <p className="w-note">
      QR encoding unavailable. Use the signed token below.
    </p>
  ) : (
    <div style={{ display: "flex", justifyContent: "center", padding: 8 }}>
      <canvas
        ref={canvas}
        aria-label="Scannable signed station token, valid for five minutes"
        role="img"
        style={{ maxWidth: "100%", height: "auto", borderRadius: 7 }}
      />
    </div>
  )
}
