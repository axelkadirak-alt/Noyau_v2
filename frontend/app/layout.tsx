import type { Metadata } from "next";
import { Sidebar } from "@/components/Sidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Noyau — stock & forecast",
  description: "Optimisation de stock et prévision de demande pour grossistes",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const demoMode = !process.env.NEXT_PUBLIC_API_URL;
  return (
    <html lang="fr">
      <body className="font-sans">
        {demoMode && (
          <div className="bg-warn/10 border-b border-warn/30 text-warn text-xs text-center py-1.5">
            Mode démo — données mockées. Pour brancher la vraie API, défi&shy;nis <span className="font-mono">NEXT_PUBLIC_API_URL</span> dans <span className="font-mono">.env.local</span>.
          </div>
        )}
        <div className="flex">
          <Sidebar />
          <main className="flex-1 p-8 max-w-[1400px]">{children}</main>
        </div>
      </body>
    </html>
  );
}
