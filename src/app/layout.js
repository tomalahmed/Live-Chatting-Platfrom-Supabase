import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "@heroui/styles";
import NavigationSidebar from "@/components/NavigationSidebar";
import AppChrome from "@/components/AppChrome";
import { AuthProvider } from "@/contexts/AuthContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Live Chat Platform",
  description: "Real-time messaging application",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/*
        Layout note (responsive):
        - Mobile: single column, full height; AppChrome adds bottom tabs + safe-area padding.
        - lg+: left icon rail (NavigationSidebar) + main column.
        I removed the old duplicate top bar (hamburger did nothing) to reduce noise on phones.
      */}
      <body className="h-dvh min-h-0 flex flex-col bg-slate-100 text-slate-900 lg:flex-row overflow-hidden font-sans">
        <AuthProvider>
          <div className="hidden lg:flex w-[4.5rem] shrink-0 border-r border-slate-200/80 bg-white">
            <NavigationSidebar />
          </div>

          <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <AppChrome>
              {/*
                px-0 on small screens = edge-to-edge lists/chats (feels like a native app).
                Padding comes back on large screens where there is more whitespace.
              */}
              <div className="mx-auto flex h-full min-h-0 w-full max-w-7xl flex-1 flex-col px-0 py-0 sm:px-3 lg:px-8 lg:py-6">
                {children}
              </div>
            </AppChrome>
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
