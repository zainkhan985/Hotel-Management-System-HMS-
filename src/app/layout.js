import "./globals.css";
import { AuthProvider } from "../lib/authContext";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";

export const metadata = {
  title: "Grand Horizon - Hotel Management System (HMS)",
  description: "Enterprise Hotel Management System built with Next.js, Node.js and MySQL",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-slate-950 text-slate-100 antialiased selection:bg-blue-600 selection:text-white">
        <AuthProvider>
          <div className="flex h-screen w-screen overflow-hidden">
            <Sidebar />
            <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
              <Header />
              <main className="flex-1 overflow-y-auto p-6 lg:p-8">
                <div className="max-w-7xl mx-auto w-full pb-12">
                  {children}
                </div>
              </main>
            </div>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
