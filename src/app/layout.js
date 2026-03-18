import "./globals.css";

export const metadata = {
  title: "Faceless YT Automation",
  description: "AI-powered faceless YouTube channel automation platform",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
