import "./globals.css";
import localFont from "next/font/local";
import { AuthProvider } from "../lib/authContext";
import { getSession } from "../lib/session";
import AppShell from "../components/AppShell";
import { DialogProvider } from "../components/DialogProvider";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-sans",
  weight: "100 900",
});

const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata = {
  title: "AURELMONT HOUSE — Domaine d'Aurelmont PMS",
  description: "AURELMONT HOUSE Front Desk, Housekeeping & Estate Operations",
};

export default async function RootLayout({ children }) {
  const session = await getSession();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:wght@400;700&family=Manrope:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="bg-[#EEECE6] text-[#202322] font-sans antialiased selection:bg-[#14213D] selection:text-[#F7F4EE]">
        <AuthProvider initialUser={session}>
          <DialogProvider>
            <AppShell>{children}</AppShell>
          </DialogProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
