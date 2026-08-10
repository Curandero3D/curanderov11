"use client";

import { ChangeEvent, useRef } from "react";
import { DesignParams, HolderShape, TextCase } from "@/lib/types";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line pb-5 mb-5 last:border-0">
      <h3 className="text-xs uppercase tracking-widest text-ember font-semibold mb-3">{title}</h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-parchment/80 min-h-[38px]">
      <span className="shrink-0">{label}</span>
      <div className="flex-1 flex justify-end">{children}</div>
    </label>
  );
}

function MiniNumberInput({ value, step = 0.1, onChange }: { value: number; step?: number; onChange: (v: number) => void }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      value={value}
      step={step}
      onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      className="w-full h-9 bg-panel border border-line rounded-md px-1 text-center text-sm text-parchment focus:outline-none focus:ring-1 focus:ring-ember"
    />
  );
}
function NumberInput({
  value,
  onChange,
  step = 0.1,
  min,
  max,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
}) {
  const clamp = (v: number) => {
    if (min !== undefined && v < min) return min;
    if (max !== undefined && v > max) return max;
    return v;
  };
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return (
    <div className="flex items-stretch">
      <button
        type="button"
        onClick={() => onChange(round(clamp(value - step)))}
        className="w-9 h-10 shrink-0 bg-panel2 border border-line border-r-0 rounded-l-md text-parchment/70 text-lg leading-none active:bg-panel"
        aria-label="Disminuir"
      >
        −
      </button>
      <input
        type="number"
        inputMode="decimal"
        value={value}
        step={step}
        min={min}
        max={max}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        className="w-16 h-10 bg-panel2 border border-line px-1 text-center text-parchment focus:outline-none focus:ring-1 focus:ring-ember"
      />
      <button
        type="button"
        onClick={() => onChange(round(clamp(value + step)))}
        className="w-9 h-10 shrink-0 bg-panel2 border border-line border-l-0 rounded-r-md text-parchment/70 text-lg leading-none active:bg-panel"
        aria-label="Aumentar"
      >
        +
      </button>
    </div>
  );
}

export default function ControlPanel({
  params,
  setParams,
  onFontUpload,
  fontName,
  fontPresets,
  onFontPresetSelect,
  onExportSTL,
  onExportOBJ,
  onExport3MF,
  onOrder,
}: {
  params: DesignParams;
  setParams: (p: DesignParams) => void;
  onFontUpload: (file: File) => void;
  fontName: string;
  fontPresets: { name: string; url: string }[];
  onFontPresetSelect: (url: string, name: string) => void;
  onExportSTL: () => void;
  onExportOBJ: () => void;
  onExport3MF: () => void;
  onOrder: () => void;
}) {
  const fontInputRef = useRef<HTMLInputElement>(null);
  const update = <K extends keyof DesignParams>(key: K, value: DesignParams[K]) =>
    setParams({ ...params, [key]: value });

  const getLetterOffset = (i: number) => params.letterOffsets[i] || { x: 0, y: 0, z: 0 };
  const setLetterOffset = (i: number, axis: "x" | "y" | "z", v: number) => {
    const next = params.letterOffsets.map((o) => ({ ...o }));
    while (next.length <= i) next.push({ x: 0, y: 0, z: 0 });
    next[i] = { ...next[i], [axis]: v };
    setParams({ ...params, letterOffsets: next });
  };
  const resetLetterOffsets = () => setParams({ ...params, letterOffsets: [] });

  const handleFontFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFontUpload(file);
  };

  return (
    <div className="h-full overflow-y-auto pr-2 -mr-2">
      <Section title="Texto">
        <input
          value={params.text}
          onChange={(e) => update("text", e.target.value.slice(0, 20))}
          placeholder="Escribe un nombre"
          className="w-full bg-panel2 border border-line rounded-md px-3 py-3 text-parchment text-lg font-display focus:outline-none focus:ring-1 focus:ring-ember min-h-[46px]"
        />
        <Row label="Capitalización">
          <select
            value={params.textCase}
            onChange={(e) => update("textCase", e.target.value as TextCase)}
            className="bg-panel2 border border-line rounded-md px-2 py-2 text-parchment min-h-[40px]"
          >
            <option value="upper">MAYÚSCULAS</option>
            <option value="lower">minúsculas</option>
            <option value="asis">Tal cual</option>
          </select>
        </Row>
        <Row label="Centrado automático">
          <input
            type="checkbox"
            checked={params.autoCenter}
            onChange={(e) => update("autoCenter", e.target.checked)}
            className="accent-ember w-5 h-5"
          />
        </Row>
        <Row label="Espaciado (mm)">
          <NumberInput value={params.letterSpacing} step={0.1} min={0} onChange={(v) => update("letterSpacing", v)} />
        </Row>
      </Section>

      <Section title="Tipografía">
        <select
          value=""
          onChange={(e) => {
            const preset = fontPresets.find((f) => f.url === e.target.value);
            if (preset) onFontPresetSelect(preset.url, preset.name);
          }}
          className="w-full bg-panel2 border border-line rounded-md px-2 py-2 text-sm text-parchment"
        >
          <option value="" disabled>
            Elegir fuente incluida...
          </option>
          {fontPresets.map((f) => (
            <option key={f.url} value={f.url}>
              {f.name}
            </option>
          ))}
        </select>
        <button
          onClick={() => fontInputRef.current?.click()}
          className="w-full bg-panel2 hover:bg-panel border border-line rounded-md px-3 py-2 text-sm text-parchment transition-colors"
        >
          Subir mi propia fuente (.ttf / .otf)
        </button>
        <p className="text-xs text-parchment/50">Fuente actual: {fontName}</p>
        <input ref={fontInputRef} type="file" accept=".ttf,.otf" className="hidden" onChange={handleFontFile} />
      </Section>

      <Section title="Tamaño de letras">
        <Row label="Alto (mm)">
          <NumberInput value={params.letterHeight} step={0.5} min={3} max={30} onChange={(v) => update("letterHeight", v)} />
        </Row>
        <Row label="Espesor / relieve (mm)">
          <NumberInput
            value={params.letterThickness}
            step={0.1}
            min={0.4}
            max={5}
            onChange={(v) => update("letterThickness", v)}
          />
        </Row>
        <Row label="Ancho (escala)">
          <NumberInput
            value={params.letterWidthScale}
            step={0.05}
            min={0.5}
            max={2}
            onChange={(v) => update("letterWidthScale", v)}
          />
        </Row>
        <Row label="Autoescalar al soporte">
          <input
            type="checkbox"
            checked={params.autoScaleToFit}
            onChange={(e) => update("autoScaleToFit", e.target.checked)}
            className="accent-ember w-5 h-5"
          />
        </Row>
      </Section>

      <Section title="Bordes">
        <Row label="Activar borde">
          <input
            type="checkbox"
            checked={params.borderEnabled}
            onChange={(e) => update("borderEnabled", e.target.checked)}
            className="accent-ember w-5 h-5"
          />
        </Row>
        <Row label="Estilo del borde">
          <select
            value={params.borderStyle}
            onChange={(e) => update("borderStyle", e.target.value as "plaque" | "silhouette")}
            className="bg-panel2 border border-line rounded-md px-2 py-2 text-parchment min-h-[40px]"
          >
            <option value="silhouette">Contorno de las letras</option>
            <option value="plaque">Rectángulo redondeado</option>
          </select>
        </Row>
        <Row label="Grosor (mm)">
          <NumberInput
            value={params.borderThickness}
            step={0.1}
            min={0.1}
            onChange={(v) => update("borderThickness", v)}
          />
        </Row>
        {params.lettersAsBase && (
          <p className="text-xs text-parchment/50">
            No te preocupes por pasarte de grosor: en modo "Letras como base" el borde
            también se perfora, así que nunca tapa el túnel del lápiz.
          </p>
        )}
        <Row label="Margen (mm)">
          <NumberInput value={params.borderMargin} step={0.1} min={0} max={6} onChange={(v) => update("borderMargin", v)} />
        </Row>
      </Section>

      <Section title="Soporte del lápiz">
        <Row label="Forma">
          <select
            value={params.holderShape}
            onChange={(e) => update("holderShape", e.target.value as HolderShape)}
            className="bg-panel2 border border-line rounded-md px-2 py-2 text-parchment min-h-[40px]"
          >
            <option value="hex">Hexagonal</option>
            <option value="round">Redondo</option>
          </select>
        </Row>
        <Row label="Diámetro / ancho (mm)">
          <NumberInput
            value={params.pencilDiameter}
            step={0.1}
            min={4}
            max={15}
            onChange={(v) => update("pencilDiameter", v)}
          />
        </Row>
        <Row label="Holgura (mm)">
          <NumberInput value={params.clearance} step={0.05} min={0} max={1} onChange={(v) => update("clearance", v)} />
        </Row>
        <Row label="Grosor de pared (mm)">
          <NumberInput
            value={params.wallThickness}
            step={0.1}
            min={1}
            max={5}
            onChange={(v) => update("wallThickness", v)}
          />
        </Row>
        <Row label="Longitud (mm)">
          <NumberInput
            value={params.holderLength}
            step={1}
            min={15}
            max={120}
            onChange={(v) => update("holderLength", v)}
          />
        </Row>
        <Row label="Anillo cerrado (sin abertura)">
          <input
            type="checkbox"
            checked={params.closedRing}
            onChange={(e) => update("closedRing", e.target.checked)}
            className="accent-ember w-5 h-5"
          />
        </Row>
        <Row label="Letras como base (túnel real)">
          <input
            type="checkbox"
            checked={params.lettersAsBase}
            onChange={(e) => {
              const enabled = e.target.checked;
              const minThickness = Math.round((params.pencilDiameter + params.clearance * 2 + 4) * 10) / 10;
              const minHeight = Math.round((params.pencilDiameter + params.clearance * 2 + 12) * 10) / 10;
              setParams({
                ...params,
                lettersAsBase: enabled,
                letterThickness: enabled && params.letterThickness < minThickness ? minThickness : params.letterThickness,
                letterHeight: enabled && params.letterHeight < minHeight ? minHeight : params.letterHeight,
              });
            }}
            className="accent-ember w-5 h-5"
          />
        </Row>
        {params.lettersAsBase && (
          <p className="text-xs text-parchment/50">
            Cada letra se extruye con cuerpo propio (usa "Espesor/relieve" en Tamaño de
            letras como la profundidad del bloque) y se le perfora un túnel recto por
            donde entra el lápiz — sin tubo aparte, como cuentas ensartadas. "Forma"
            (arriba) define el perfil real de ese túnel: hexagonal o redondo, según tu
            lápiz. Ajustamos Espesor y Alto automáticamente para que quepa; puedes
            subirlos más. La "Longitud (mm)" no aplica en este modo.
          </p>
        )}
        {!params.lettersAsBase && (
          <Row label="Apertura del clip (°)">
            <NumberInput
              value={params.openingAngleDeg}
              step={1}
              min={20}
              max={140}
              onChange={(v) => update("openingAngleDeg", v)}
            />
          </Row>
        )}
        {params.closedRing && !params.lettersAsBase && (
          <p className="text-xs text-parchment/50">
            Con el anillo cerrado, la abertura de arriba se ignora — el lápiz entra por un
            extremo, no a presión de lado.
          </p>
        )}
      </Section>

      <Section title="Acabado">
        <Row label="Redondeo de letras (mm)">
          <NumberInput value={params.filletRadius} step={0.05} min={0} max={1} onChange={(v) => update("filletRadius", v)} />
        </Row>
        <Row label="Chaflán en el soporte">
          <input
            type="checkbox"
            checked={params.chamfer}
            onChange={(e) => update("chamfer", e.target.checked)}
            className="accent-ember w-5 h-5"
          />
        </Row>
      </Section>

      <Section title="Posición del texto y borde">
        <Row label="Altura del texto (mm)">
          <NumberInput value={params.textHeightOffset} step={0.1} onChange={(v) => update("textHeightOffset", v)} />
        </Row>
        <Row label="Profundidad del texto (mm)">
          <NumberInput
            value={params.textDepthOffset}
            step={0.1}
            min={-10}
            max={10}
            onChange={(v) => update("textDepthOffset", v)}
          />
        </Row>
        <Row label="Altura del borde (mm)">
          <NumberInput
            value={params.borderHeightOffset}
            step={0.1}
            onChange={(v) => update("borderHeightOffset", v)}
          />
        </Row>
        <Row label="Profundidad del borde (mm)">
          <NumberInput
            value={params.borderDepthOffset}
            step={0.1}
            min={-10}
            max={10}
            onChange={(v) => update("borderDepthOffset", v)}
          />
        </Row>
        <p className="text-xs text-parchment/50">
          "Altura" = qué tanto sobresale de la superficie. "Profundidad" = corrimiento de lado
          a lado sobre la cara superior del soporte.
        </p>

        {params.lettersAsBase && (
          <>
            <div className="pt-2 border-t border-line" />
            <Row label="Altura del túnel (mm)">
              <NumberInput
                value={params.tunnelHeightOffset}
                step={0.1}
                onChange={(v) => update("tunnelHeightOffset", v)}
              />
            </Row>
            <Row label="Profundidad del túnel (mm)">
              <NumberInput
                value={params.tunnelDepthOffset}
                step={0.1}
                onChange={(v) => update("tunnelDepthOffset", v)}
              />
            </Row>
            {params.holderShape === "hex" && (
              <Row label="Ángulo del túnel (°)">
                <NumberInput
                  value={params.tunnelRotationDeg}
                  step={1}
                  min={-30}
                  max={30}
                  onChange={(v) => update("tunnelRotationDeg", v)}
                />
              </Row>
            )}
            <p className="text-xs text-parchment/50">
              Mueve el túnel del lápiz de forma independiente al texto (sube/baja dentro
              del bloque de la letra, o lo corre de lado a lado). Útil si el hueco te
              queda muy cerca del borde de alguna letra.
              {params.holderShape === "hex" &&
                " El ángulo gira el hexágono del túnel sobre su propio eje (por ejemplo, para que quede una cara plana arriba en vez de una arista) — con forma redonda no hay diferencia visual."}
            </p>
          </>
        )}
      </Section>

      <Section title="Posición individual de cada letra">
        <p className="text-xs text-parchment/50">
          Ajusta cada letra por separado: X = a lo largo del lápiz, Y = qué tanto
          sobresale, Z = de lado a lado. No mueve a las demás letras.
          {params.lettersAsBase && " El túnel real no sigue estos ajustes: es una línea recta fija."}
        </p>
        <div className="space-y-2">
          {Array.from(params.text).map((ch, i) => {
            const off = getLetterOffset(i);
            return (
              <div key={i} className="bg-panel2 border border-line rounded-md p-2">
                <div className="text-sm font-display text-parchment mb-1.5">
                  {ch === " " ? "␣ (espacio)" : ch}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <div className="text-[10px] text-parchment/50 mb-0.5 text-center">X</div>
                    <MiniNumberInput value={off.x} step={0.1} onChange={(v) => setLetterOffset(i, "x", v)} />
                  </div>
                  <div>
                    <div className="text-[10px] text-parchment/50 mb-0.5 text-center">Y</div>
                    <MiniNumberInput value={off.y} step={0.1} onChange={(v) => setLetterOffset(i, "y", v)} />
                  </div>
                  <div>
                    <div className="text-[10px] text-parchment/50 mb-0.5 text-center">Z</div>
                    <MiniNumberInput value={off.z} step={0.1} onChange={(v) => setLetterOffset(i, "z", v)} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {params.letterOffsets.some((o) => o.x !== 0 || o.y !== 0 || o.z !== 0) && (
          <button onClick={resetLetterOffsets} className="btn-secondary w-full">
            Reiniciar posiciones individuales
          </button>
        )}
      </Section>

      <Section title="Colores (AMS)">
        <Row label="Texto">
          <input
            type="color"
            value={params.colorText}
            onChange={(e) => update("colorText", e.target.value)}
            className="w-12 h-10 bg-transparent border border-line rounded cursor-pointer"
          />
        </Row>
        <Row label="Borde">
          <input
            type="color"
            value={params.colorBorder}
            onChange={(e) => update("colorBorder", e.target.value)}
            className="w-12 h-10 bg-transparent border border-line rounded cursor-pointer"
          />
        </Row>
        <Row label="Soporte">
          <input
            type="color"
            value={params.colorHolder}
            onChange={(e) => update("colorHolder", e.target.value)}
            className="w-12 h-10 bg-transparent border border-line rounded cursor-pointer"
          />
        </Row>
      </Section>

      <Section title="Exportar">
        <div className="grid grid-cols-2 gap-2">
          <button onClick={onExportSTL} className="btn-secondary">
            STL
          </button>
          <button onClick={onExportOBJ} className="btn-secondary">
            OBJ
          </button>
          <button onClick={onExport3MF} className="btn-secondary col-span-2">
            3MF (Bambu Studio, con colores)
          </button>
        </div>
        <p className="text-xs text-parchment/50 mt-1">
          STEP requiere el motor CAD paramétrico (backend CadQuery) — próximamente en Fase 2.
        </p>
      </Section>

      <button onClick={onOrder} className="w-full btn-primary mt-2">
        Comprar por WhatsApp
      </button>
    </div>
  );
}
