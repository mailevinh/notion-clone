import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { NativeAuthListener } from "@/components/providers/native-auth-listener";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Notion Clone",
    template: "%s · Notion Clone",
  },
  description: "A collaborative workspace for you and your friends.",
  applicationName: "Notion Clone",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Notion Clone",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#191919" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <NativeAuthListener />
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
