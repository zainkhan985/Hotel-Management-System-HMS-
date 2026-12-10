import "./globals.css";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import localFont from "next/font/local";
import { AuthProvider } from "../lib/authContext";
import { getSession } from "../lib/session";
import AppShell from "../components/AppShell";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600"],
  variable: "--font-fraunces",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata = {
  title: "Grand Horizon — Coastal Property Management",
  description: "Coastal Hospitality & Front Desk Operations",
};

export default async function RootLayout({ children }) {
  const session = await getSession();

  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${geistMono.variable}`}
    >
      <body className="bg-[#F4EFE6] text-[#22313A] font-sans antialiased selection:bg-[#E07A5F] selection:text-white">
        <AuthProvider initialUser={session}>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
