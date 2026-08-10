import opentype from "opentype.js";
import * as THREE from "three";

/**
 * Carga una fuente TTF/OTF desde una URL pública (ej. /fonts/default.ttf).
 */
export async function loadFontFromUrl(url: string): Promise<opentype.Font> {
  const buf = await fetch(url).then((r) => {
    if (!r.ok) throw new Error(`No se pudo cargar la fuente: ${url}`);
    return r.arrayBuffer();
  });
  return opentype.parse(buf);
}

/**
 * Carga una fuente TTF/OTF subida por el usuario.
 */
export async function loadFontFromFile(file: File): Promise<opentype.Font> {
  const buf = await file.arrayBuffer();
  return opentype.parse(buf);
}

interface Pt {
  x: number;
  y: number;
}

function contourSignedArea(pts: Pt[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    a += p1.x * p2.y - p2.x * p1.y;
  }
  return a / 2;
}

/** Prueba punto-en-polígono (ray casting), para saber si un contorno está DENTRO de otro. */
function pointInPolygon(point: Pt, polygon: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const denom = yj - yi || 1e-12;
    const intersect = yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / denom + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Aplana los comandos de un glifo opentype (M/L/C/Q/Z) en subcontornos poligonales. */
function flattenGlyphPath(path: opentype.Path, curveSteps = 10): Pt[][] {
  const subpaths: Pt[][] = [];
  let current: Pt[] = [];
  let cx = 0;
  let cy = 0;

  const closeCurrent = () => {
    if (current.length > 2) subpaths.push(current);
    current = [];
  };

  for (const cmd of path.commands as any[]) {
    if (cmd.type === "M") {
      closeCurrent();
      current.push({ x: cmd.x, y: cmd.y });
      cx = cmd.x;
      cy = cmd.y;
    } else if (cmd.type === "L") {
      current.push({ x: cmd.x, y: cmd.y });
      cx = cmd.x;
      cy = cmd.y;
    } else if (cmd.type === "C") {
      for (let i = 1; i <= curveSteps; i++) {
        const t = i / curveSteps;
        const mt = 1 - t;
        const x = mt * mt * mt * cx + 3 * mt * mt * t * cmd.x1 + 3 * mt * t * t * cmd.x2 + t * t * t * cmd.x;
        const y = mt * mt * mt * cy + 3 * mt * mt * t * cmd.y1 + 3 * mt * t * t * cmd.y2 + t * t * t * cmd.y;
        current.push({ x, y });
      }
      cx = cmd.x;
      cy = cmd.y;
    } else if (cmd.type === "Q") {
      for (let i = 1; i <= curveSteps; i++) {
        const t = i / curveSteps;
        const mt = 1 - t;
        const x = mt * mt * cx + 2 * mt * t * cmd.x1 + t * t * cmd.x;
        const y = mt * mt * cy + 2 * mt * t * cmd.y1 + t * t * cmd.y;
        current.push({ x, y });
      }
      cx = cmd.x;
      cy = cmd.y;
    } else if (cmd.type === "Z") {
      closeCurrent();
    }
  }
  closeCurrent();
  return subpaths;
}

/**
 * Convierte un caracter en una lista de THREE.Shape (una por cada pieza sólida
 * separada del glifo — por ejemplo la "i" tiene DOS piezas: el palo y el punto,
 * que NO deben tratarse como hueco una de la otra). Los huecos reales (como el
 * interior de la O, la A, la B...) se detectan por anidamiento real
 * (punto-en-polígono), no por tamaño, para que casos como el punto de la "i",
 * los acentos (á, é, í, ó, ú) o la virgulilla de la "ñ" salgan como piezas
 * sólidas propias en vez de agujeros mal puestos (que antes producían
 * geometría inválida y, al perforar el túnel, STL no-manifold).
 * fontSizeMm controla el alto aproximado del glifo en mm (1 unidad = 1mm en esta app).
 */
export function charToShapes(font: opentype.Font, char: string, fontSizeMm: number): THREE.Shape[] {
  if (char === " ") return [];
  const path = font.getPath(char, 0, 0, fontSizeMm);
  const subpaths = flattenGlyphPath(path);
  if (subpaths.length === 0) return [];

  // Se invierte el eje Y aquí a propósito: más adelante el texto se "acuesta" con una
  // rotación de -90° sobre X para que quede plano encima del soporte, y esa rotación
  // invierte verticalmente el glifo. Se compensa invirtiéndolo aquí para que salga
  // derecho (si no, las letras salen de cabeza / en espejo, ej. la M se ve como W).
  const flipped = subpaths.map((pts) => pts.map((p) => ({ x: p.x, y: -p.y })));

  const n = flipped.length;
  if (n === 1) {
    return [new THREE.Shape(flipped[0].map((p) => new THREE.Vector2(p.x, p.y)))];
  }

  // Profundidad de anidamiento: cuántos otros contornos contienen a este.
  const depth: number[] = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const testPt = flipped[i][0];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      if (pointInPolygon(testPt, flipped[j])) depth[i]++;
    }
  }

  // Profundidad par = pieza sólida propia (exterior). Profundidad impar = hueco
  // de su padre inmediato.
  const shapeByIndex = new Map<number, THREE.Shape>();
  const shapes: THREE.Shape[] = [];
  for (let i = 0; i < n; i++) {
    if (depth[i] % 2 === 0) {
      const shape = new THREE.Shape(flipped[i].map((p) => new THREE.Vector2(p.x, p.y)));
      shapeByIndex.set(i, shape);
      shapes.push(shape);
    }
  }

  for (let i = 0; i < n; i++) {
    if (depth[i] % 2 !== 1) continue;
    // Padre inmediato = el contorno par que lo contiene con la menor área (el más cercano).
    let parentIndex = -1;
    let parentArea = Infinity;
    for (let j = 0; j < n; j++) {
      if (i === j || depth[j] % 2 !== 0) continue;
      if (pointInPolygon(flipped[i][0], flipped[j])) {
        const area = Math.abs(contourSignedArea(flipped[j]));
        if (area < parentArea) {
          parentArea = area;
          parentIndex = j;
        }
      }
    }
    const parentShape = parentIndex >= 0 ? shapeByIndex.get(parentIndex) : undefined;
    if (parentShape) {
      parentShape.holes.push(new THREE.Path(flipped[i].map((p) => new THREE.Vector2(p.x, p.y))));
    }
  }

  return shapes;
}

export function charAdvance(font: opentype.Font, char: string, fontSizeMm: number): number {
  if (char === " ") return fontSizeMm * 0.35;
  return font.getAdvanceWidth(char, fontSizeMm);
}
