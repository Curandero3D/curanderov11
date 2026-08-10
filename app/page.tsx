"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import opentype from "opentype.js";
import { DEFAULT_PARAMS, DesignParams } from "@/lib/types";
import { useBuiltModel } from "@/components/Model";
import ControlPanel from "@/components/ControlPanel";
import { exportSTL, exportOBJ, export3MF } from "@/lib/exporters";
import { FONT_PRESETS } from "@/lib/fontPresets";

const Scene3D = dynamic(() => import("@/components/Scene3D"), { ssr: false });

const WHATSAPP_NUMBER = "524772259654";
const DEFAULT_FONT_URL = "/fonts/default.ttf"; // Poppins Bold (incluida)

export default function Home() {
  const [params, setParams] = useState<DesignParams>(DEFAULT_PARAMS);
  const [font, setFont] = useState<opentype.Font | null>(null);
  const [fontName, setFontName] = useState("Poppins Bold (recomendada, gruesa para imprimir)");
  const [fontError, setFontError] = useState<string | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [mobilePreviewExpanded, setMobilePreviewExpanded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const model = useBuiltModel(params, font);

  useEffect(() => {
    opentype
      .load(DEFAULT_FONT_URL)
      .then((f) => setFont(f))
      .catch(() =>
        setFontError(
          "No se encontró una fuente por defecto en /public/fonts/default.ttf. Sube una fuente TTF/OTF para continuar."
        )
      );
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const handleFontUpload = async (file: File) => {
    const buf = await file.arrayBuffer();
    try {
      const f = opentype.parse(buf);
      setFont(f);
      setFontName(file.name);
      setFontError(null);
    } catch {
      setFontError("No se pudo leer esa fuente. Verifica que sea un archivo .ttf o .otf válido.");
    }
  };

  const handlePresetSelect = async (url: string, name: string) => {
    try {
      const f = await opentype.load(url);
      setFont(f);
      setFontName(name);
      setFontError(null);
    } catch {
      setFontError(`No se pudo cargar la fuente preinstalada "${name}".`);
    }
  };

  const bodiesForExport = () => {
    if (!model) return [];
    return [
      ...(model.holder ? [{ name: "Soporte", geometry: model.holder, colorHex: params.colorHolder }] : []),
      ...model.border.map((geo, i) => ({ name: `Borde_${i}`, geometry: geo, colorHex: params.colorBorder })),
      ...model.letters.map((geo, i) => ({ name: `Letra_${i}`, geometry: geo, colorHex: params.colorText })),
    ];
  };

  const filenameBase = () => (params.text || "diseño").trim().replace(/\s+/g, "_").toLowerCase();

  const handleOrder = () => {
    // WhatsApp no permite adjuntar archivos automáticamente desde un link (ni
    // navegador ni la propia app lo habilitan, por seguridad/spam). Lo más
    // cercano: descargamos el STL y una captura del modelo con un solo toque,
    // y abrimos WhatsApp con el mensaje ya armado — el cliente solo tiene que
    // adjuntarlos desde "Recientes/Descargas" al enviar.
    try {
      exportSTL(bodiesForExport(), filenameBase());
    } catch (e) {
      console.error("No se pudo generar el STL para el pedido", e);
    }

    const canvas = canvasRef.current;
    if (canvas) {
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `curandero3d_${filenameBase()}.png`;
      a.click();
    }

    const msg = [
      "¡Hola! Quiero pedir un porta-nombres 3D de Curandero 3D 🔮",
      `Nombre: ${params.text}`,
      `Fuente: ${fontName}`,
      `Soporte: ${params.holderShape === "hex" ? "Hexagonal" : "Redondo"} (${params.pencilDiameter}mm)${
        params.lettersAsBase ? " — letras como base" : ""
      }`,
      `Medidas: ${params.holderLength}mm de largo, letras de ${params.letterHeight}mm`,
      `Colores: texto ${params.colorText}, borde ${params.colorBorder}, soporte ${params.colorHolder}`,
      "(Te acabo de descargar el archivo STL y una imagen del modelo — los adjunto aquí)",
    ].join("\n");
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;

    // Pequeño respiro para que las descargas alcancen a dispararse antes de
    // cambiar de pestaña/app hacia WhatsApp.
    setTimeout(() => window.open(url, "_blank"), 400);
  };

  return (
    <main className="h-screen w-screen flex flex-col overflow-hidden">
      <header className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-line shrink-0">
        <div>
          <h1 className="font-display text-lg sm:text-xl tracking-wide">Curandero 3D</h1>
          <p className="text-[11px] sm:text-xs text-parchment/50">Personalizador de Nombres para Lápices</p>
        </div>
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="btn-secondary"
          aria-label="Cambiar tema"
        >
          {theme === "dark" ? "☾ Oscuro" : "☀ Claro"}
        </button>
      </header>

      <div className="flex-1 flex flex-col md:flex-row gap-4 p-4 overflow-hidden min-h-0">
        {/* Vista 3D: en celular va arriba y SIEMPRE visible (para ver los cambios en vivo
            mientras se ajustan parámetros abajo); en escritorio va al lado, ocupando todo. */}
        <section
          className={`flex flex-col shrink-0 md:shrink md:order-2 md:flex-1 md:h-full transition-all ${
            mobilePreviewExpanded ? "h-[62vh]" : "h-[30vh]"
          } md:!h-full`}
        >
          {fontError && (
            <div className="mb-2 text-sm bg-panel2 border border-ember/50 text-ember rounded-md px-3 py-2 shrink-0">
              {fontError}
            </div>
          )}
          <div className="flex-1 min-h-0 relative">
            <Scene3D
              model={model}
              colorHolder={params.colorHolder}
              colorText={params.colorText}
              colorBorder={params.colorBorder}
              onCanvasReady={(c) => (canvasRef.current = c)}
            />
            <button
              onClick={() => setMobilePreviewExpanded((v) => !v)}
              className="md:hidden absolute bottom-3 right-3 bg-panel/90 border border-line rounded-full w-11 h-11 flex items-center justify-center text-lg backdrop-blur-sm active:scale-95"
              aria-label={mobilePreviewExpanded ? "Achicar vista 3D" : "Agrandar vista 3D"}
            >
              {mobilePreviewExpanded ? "⤡" : "⤢"}
            </button>
          </div>
        </section>

        <aside className="md:order-1 md:w-[380px] w-full bg-panel border border-line rounded-xl2 p-4 flex-1 md:h-full overflow-hidden flex flex-col min-h-0">
          <ControlPanel
            params={params}
            setParams={setParams}
            onFontUpload={handleFontUpload}
            fontName={fontName}
            fontPresets={FONT_PRESETS}
            onFontPresetSelect={handlePresetSelect}
            onExportSTL={() => exportSTL(bodiesForExport(), filenameBase())}
            onExportOBJ={() => exportOBJ(bodiesForExport(), filenameBase())}
            onExport3MF={() => export3MF(bodiesForExport(), filenameBase())}
            onOrder={handleOrder}
          />
        </aside>
      </div>
    </main>
  );
}
