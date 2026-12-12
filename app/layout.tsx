import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Beach, Please! Quest — Make the moment yours",
  description:
    "Your people. Your music. Your next unforgettable moment. A festival engagement and artist content platform — independent hackathon demo.",
  applicationName: "Beach, Please! Quest",
  robots: { index: false, follow: false },
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body>{children}</body>
    </html>
  )
}
