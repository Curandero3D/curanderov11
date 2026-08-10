import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Curandero 3D — Personalizador de Nombres para Lápices",
  description:
    "Diseña y descarga en segundos un porta-nombres impreso en 3D para lápices, personalizado con tu nombre, tipografía y colores. Listo para Bambu Studio.",
  keywords: ["porta nombres 3D", "lápiz personalizado", "impresión 3D León Guanajuato", "Bambu Studio", "Curandero 3D"],
  openGraph: {
    title: "Curandero 3D — Personalizador de Nombres para Lápices",
    description: "Genera modelos 3D paramétricos personalizados, listos para imprimir.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="dark">
      <body className="bg-void text-parchment font-body antialiased">{children}</body>
    </html>
  );
}
