import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import AuthGate from "@/components/AuthGate";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins" });

export const metadata: Metadata = {
  title: "DPE Estudos",
  description: "Horas, revisões, ciclo e caderno de erros para o concurso da Defensoria",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#15803d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={poppins.variable}>
      <body className="bg-surface text-on-surface antialiased min-h-screen">
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
