import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Transcribeio | Private transcription, yours for life",
  description:
    "Turn English audio into editable, precisely timed transcripts. Process audio privately and save your work with one lifetime purchase.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
