export type HolderShape = "hex" | "round";

export type TextCase = "upper" | "lower" | "asis";

export interface DesignParams {
  // Texto
  text: string;
  textCase: TextCase;
  letterSpacing: number; // mm extra entre letras
  autoCenter: boolean;

  // Tamaño de letras
  letterHeight: number; // mm, alto de cada glifo
  letterThickness: number; // mm, cuanto sobresale (relieve) o profundiza (grabado)
  letterWidthScale: number; // escala horizontal 0.5 - 2
  autoScaleToFit: boolean;

  // Modo
  engraveMode: "relief" | "engrave"; // relieve (sobresale) o grabado (hundido)

  // Bordes
  borderEnabled: boolean;
  borderStyle: "plaque" | "silhouette"; // rectángulo redondeado, o contorno que sigue las letras
  borderThickness: number; // mm: 0.5 | 0.8 | 1 | 1.5 | 2
  borderMargin: number; // mm alrededor del texto

  // Soporte del lápiz
  holderShape: HolderShape;
  closedRing: boolean; // true = anillo completo cerrado, sin abertura (no es clip a presión)
  lettersAsBase: boolean; // true = sin tubo de soporte; cada letra lleva su propio clip integrado
  pencilDiameter: number; // mm, ancho entre caras (hex) o diámetro (round)
  clearance: number; // holgura mm
  wallThickness: number; // mm grosor de pared del soporte
  holderLength: number; // mm, largo a lo largo del lápiz (auto si autoScaleToFit)
  openingAngleDeg: number; // apertura del clip en grados (ignorado si closedRing = true)

  // Acabado
  filletRadius: number; // mm, redondeo de bordes de las letras (aproximado visualmente vía bevel)
  chamfer: boolean;

  // Colores (solo visual/3MF, no afecta geometría)
  colorText: string;
  colorBorder: string;
  colorHolder: string;

  // Posición manual fina (ajustes sobre la posición automática)
  textHeightOffset: number; // mm, + = más saliente, - = más hundido
  textDepthOffset: number; // mm, recorre el texto de lado a lado sobre la cara superior
  borderHeightOffset: number; // mm, + = más saliente, - = más hundido
  borderDepthOffset: number; // mm, recorre el borde de lado a lado sobre la cara superior

  // Posición del túnel real (modo "letras como base"), independiente del texto/borde
  tunnelHeightOffset: number; // mm, mueve el túnel arriba/abajo dentro del bloque de la letra
  tunnelDepthOffset: number; // mm, mueve el túnel de lado a lado sobre la cara superior
  tunnelRotationDeg: number; // grados, gira el perfil del túnel sobre su propio eje (solo hex)

  // Ajuste manual por letra individual (índice = posición del caracter en el texto).
  // Un elemento faltante o { x:0, y:0, z:0 } significa "sin ajuste" para esa letra.
  letterOffsets: { x: number; y: number; z: number }[];
}

export const DEFAULT_PARAMS: DesignParams = {
  text: "IMER",
  textCase: "upper",
  letterSpacing: 0.6,
  autoCenter: true,

  letterHeight: 7,
  letterThickness: 1.4,
  letterWidthScale: 1,
  autoScaleToFit: true,

  engraveMode: "relief",

  borderEnabled: true,
  borderStyle: "silhouette",
  borderThickness: 0.8,
  borderMargin: 1.5,

  holderShape: "hex",
  closedRing: false,
  lettersAsBase: false,
  pencilDiameter: 7.8,
  clearance: 0.25,
  wallThickness: 2.2,
  holderLength: 40,
  openingAngleDeg: 70,

  filletRadius: 0.3,
  chamfer: false,

  colorText: "#e6c88a",
  colorBorder: "#7a1f1f",
  colorHolder: "#171512",

  textHeightOffset: 0,
  textDepthOffset: 0,
  borderHeightOffset: 0,
  borderDepthOffset: 0,

  tunnelHeightOffset: 0,
  tunnelDepthOffset: 0,
  tunnelRotationDeg: 0,

  letterOffsets: [],
};
