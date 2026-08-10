import * as THREE from "three";
import opentype from "opentype.js";
import ClipperLib from "clipper-lib";
import { Brush, Evaluator, SUBTRACTION } from "three-bvh-csg";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { charToShapes, charAdvance } from "./font";
import { buildPencilToolGeometry } from "./holderGeometry";
import { DesignParams } from "./types";

function applyCase(text: string, mode: DesignParams["textCase"]): string {
  if (mode === "upper") return text.toUpperCase();
  if (mode === "lower") return text.toLowerCase();
  return text;
}

export interface TextBuildResult {
  letters: THREE.BufferGeometry[]; // una malla por letra (cuerpos independientes)
  totalWidth: number;
  border: THREE.BufferGeometry[]; // uno o más cuerpos (la silueta puede quedar en varios trozos)
}

const CLIPPER_SCALE = 2000; // clipper-lib trabaja con enteros; escalamos mm -> unidades enteras

/** Infla (offset hacia afuera) un conjunto de contornos 2D por `deltaMm`, uniendo los que se toquen. */
function offsetOutward(paths: { x: number; y: number }[][], deltaMm: number): { x: number; y: number }[][] {
  const validPaths = paths.filter((p) => p.length >= 3);
  if (deltaMm <= 0 || validPaths.length === 0) return validPaths;

  const scaled = validPaths.map((pts) =>
    pts.map((p) => ({ X: Math.round(p.x * CLIPPER_SCALE), Y: Math.round(p.y * CLIPPER_SCALE) }))
  );

  const co = new (ClipperLib as any).ClipperOffset();
  co.AddPaths(scaled, (ClipperLib as any).JoinType.jtRound, (ClipperLib as any).EndType.etClosedPolygon);
  const solution = new (ClipperLib as any).Paths();
  co.Execute(solution, deltaMm * CLIPPER_SCALE);

  return solution.map((path: any[]) => path.map((pt) => ({ x: pt.X / CLIPPER_SCALE, y: pt.Y / CLIPPER_SCALE })));
}

/** Prepara una geometría para el booleano: suelda vértices y quita atributos
 * viejos (normal/uv) que pueden confundir al motor CSG y dejar bordes rotos. */
function cleanForCSG(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  let g = mergeVertices(geometry, 1e-5);
  if (g.getAttribute("normal")) g.deleteAttribute("normal");
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}

/** Quita triángulos degenerados (área ~0) que a veces deja el booleano y que
 * son una causa típica de bordes non-manifold al exportar. */
function removeDegenerateTriangles(geometry: THREE.BufferGeometry, epsilon = 1e-9): THREE.BufferGeometry {
  const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = nonIndexed.getAttribute("position") as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const keptIndices: number[] = [];

  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    cross.crossVectors(ab, ac);
    if (cross.length() / 2 > epsilon) keptIndices.push(i, i + 1, i + 2);
  }

  if (keptIndices.length === pos.count) return nonIndexed;

  const newPositions = new Float32Array(keptIndices.length * 3);
  keptIndices.forEach((srcIdx, k) => {
    newPositions[k * 3] = pos.getX(srcIdx);
    newPositions[k * 3 + 1] = pos.getY(srcIdx);
    newPositions[k * 3 + 2] = pos.getZ(srcIdx);
  });

  const cleaned = new THREE.BufferGeometry();
  cleaned.setAttribute("position", new THREE.BufferAttribute(newPositions, 3));
  return cleaned;
}

/**
 * Perfora un túnel recto (a lo largo del eje X, el mismo del lápiz) a través de
 * cada cuerpo recibido, con la FORMA REAL del lápiz (hexagonal o redonda),
 * usando una resta booleana real (CSG). Se usa tanto para las letras como para
 * el borde, para que el borde nunca tape el túnel sin importar qué tan grueso
 * se ponga.
 */
function drillPencilHole(
  geos: THREE.BufferGeometry[],
  holderShape: "hex" | "round",
  apothem: number,
  centerX: number,
  totalLength: number,
  holeY: number,
  holeZ: number,
  rotationRad: number
): THREE.BufferGeometry[] {
  const tool = cleanForCSG(
    buildPencilToolGeometry(holderShape, apothem, centerX, totalLength + 6, holeY, holeZ, rotationRad)
  );

  const evaluator = new Evaluator();
  evaluator.attributes = ["position"];
  const toolBrush = new Brush(tool);
  toolBrush.updateMatrixWorld(true);

  return geos.map((geo) => {
    try {
      const cleanGeo = cleanForCSG(geo);
      const brush = new Brush(cleanGeo);
      brush.updateMatrixWorld(true);
      const result = evaluator.evaluate(brush, toolBrush, SUBTRACTION);
      let resultGeo = result.geometry as THREE.BufferGeometry;
      // Suelda vértices casi-coincidentes y quita triángulos degenerados que
      // deja el booleano — causa típica de bordes non-manifold al exportar.
      resultGeo = mergeVertices(resultGeo, 1e-4);
      resultGeo = removeDegenerateTriangles(resultGeo);
      resultGeo.computeVertexNormals();
      return resultGeo;
    } catch (e) {
      console.error("No se pudo perforar un cuerpo, se deja sólido", e);
      return geo;
    }
  });
}

/**
 * Construye la geometría de cada letra ya orientada para reposar sobre la parte
 * superior del soporte (eje de longitud = X, "arriba" = Y, profundidad = Z),
 * más el borde opcional (rectángulo o silueta que sigue el contorno del texto).
 *
 * En modo "letras como base" (p.lettersAsBase), en vez de apoyar el texto sobre
 * un tubo/soporte, cada letra (y el borde, si está activo) se extruye con
 * suficiente cuerpo y se le perfora un túnel recto —con la forma real del
 * lápiz, hex o redondo— por donde entra el lápiz. Sin tubo aparte.
 */
export function buildTextAndBorder(font: opentype.Font, p: DesignParams, outerApothem: number): TextBuildResult {
  const text = applyCase(p.text || "", p.textCase);
  const chars = Array.from(text);

  const rawWidths = chars.map((c) => charAdvance(font, c, p.letterHeight) * p.letterWidthScale);
  let totalWidth = rawWidths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * p.letterSpacing;

  let scale = 1;
  const maxWidth = p.holderLength - 4;
  if (p.autoScaleToFit && !p.lettersAsBase && totalWidth > maxWidth && totalWidth > 0) {
    scale = maxWidth / totalWidth;
    totalWidth *= scale;
  }

  const effLetterHeight = p.letterHeight * scale;
  const effSpacing = p.letterSpacing * scale;

  let letters: THREE.BufferGeometry[] = [];
  // Contornos exteriores de cada letra, en el mismo espacio 2D (antes de acostar el
  // texto), usados para generar el borde tipo "silueta" con Clipper.
  const letterOutlines: { x: number; y: number }[][] = [];

  // Y de referencia para apoyar el texto: sobre el tubo (outerApothem) en modo normal,
  // o directo desde 0 en modo "letras como base" (ahí no hay tubo debajo).
  const baseY = p.lettersAsBase ? 0 : outerApothem;

  let cursorX = p.autoCenter ? -totalWidth / 2 : 0;

  chars.forEach((c, charIndex) => {
    const shapes = charToShapes(font, c, effLetterHeight);
    const advance = charAdvance(font, c, effLetterHeight) * p.letterWidthScale;
    if (shapes.length === 0) {
      cursorX += advance + effSpacing;
      return;
    }
    const off = p.letterOffsets[charIndex] || { x: 0, y: 0, z: 0 };
    shapes.forEach((shape) => {
      const outline = shape.getPoints(16).map((v) => ({ x: v.x + cursorX + off.x, y: v.y + off.z }));
      letterOutlines.push(outline);

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: p.letterThickness,
        bevelEnabled: p.filletRadius > 0 && !p.lettersAsBase,
        bevelThickness: Math.min(p.filletRadius, p.letterThickness / 2),
        bevelSize: Math.min(p.filletRadius, 0.6),
        bevelSegments: 2,
        curveSegments: 4,
      });
      geo.rotateX(-Math.PI / 2);
      geo.translate(cursorX + off.x, baseY - 0.05 + p.textHeightOffset + off.y, off.z);
      letters.push(geo);
    });
    cursorX += advance + effSpacing;
  });

  // Centrado vertical preciso de las letras (Z), usando su caja real combinada.
  let centerZ = 0;
  if (letters.length > 0) {
    const box = new THREE.Box3();
    const tmp = new THREE.Box3();
    letters.forEach((geo) => {
      geo.computeBoundingBox();
      if (geo.boundingBox) {
        tmp.copy(geo.boundingBox);
        box.union(tmp);
      }
    });
    centerZ = (box.min.z + box.max.z) / 2;
    if (isFinite(centerZ)) {
      letters.forEach((geo) => geo.translate(0, 0, -centerZ + p.textDepthOffset));
    }
  }

  // Datos del túnel (se calculan aquí para reutilizarlos también en el borde).
  const holeApothem = p.pencilDiameter / 2 + p.clearance;
  const holeY = baseY - 0.05 + p.textHeightOffset + p.letterThickness / 2 + p.tunnelHeightOffset;
  const holeZ = p.textDepthOffset + p.tunnelDepthOffset;
  const holeCenterX = p.autoCenter ? 0 : totalWidth / 2;

  // Modo "letras como base": perforar el túnel del lápiz a través de todas las letras.
  if (p.lettersAsBase && letters.length > 0) {
    letters = drillPencilHole(
      letters,
      p.holderShape,
      holeApothem,
      holeCenterX,
      totalWidth,
      holeY,
      holeZ,
      THREE.MathUtils.degToRad(p.tunnelRotationDeg)
    );
  }

  let border: THREE.BufferGeometry[] = [];

  if (p.borderEnabled && totalWidth > 0) {
    if (p.borderStyle === "silhouette" && letterOutlines.length > 0) {
      // El borde "abraza" el contorno real de las letras (inflado por el margen).
      const offsetPaths = offsetOutward(letterOutlines, p.borderMargin);
      offsetPaths.forEach((path) => {
        if (path.length < 3) return;
        const shape = new THREE.Shape(path.map((pt) => new THREE.Vector2(pt.x, pt.y)));
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: p.borderThickness,
          bevelEnabled: false,
          curveSegments: 1,
        });
        geo.rotateX(-Math.PI / 2);
        geo.translate(
          0,
          baseY - p.borderThickness - 0.02 + p.borderHeightOffset,
          -centerZ + p.borderDepthOffset
        );
        border.push(geo);
      });
    } else {
      // Rectángulo redondeado clásico, del tamaño nominal del bloque de texto.
      const plaqueWidth = totalWidth + p.borderMargin * 2;
      const plaqueHeight = effLetterHeight + p.borderMargin * 2;
      const shape = new THREE.Shape();
      const hw = plaqueWidth / 2;
      const hh = plaqueHeight / 2;
      const r = Math.min(1.5, hh * 0.4);
      shape.moveTo(-hw + r, -hh);
      shape.lineTo(hw - r, -hh);
      shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
      shape.lineTo(hw, hh - r);
      shape.quadraticCurveTo(hw, hh, hw - r, hh);
      shape.lineTo(-hw + r, hh);
      shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
      shape.lineTo(-hw, -hh + r);
      shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: p.borderThickness,
        bevelEnabled: false,
        curveSegments: 4,
      });
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, baseY - p.borderThickness - 0.02 + p.borderHeightOffset, p.borderDepthOffset);
      border.push(geo);
    }

    // El borde también se perfora, así nunca tapa el túnel sin importar su grosor.
    if (p.lettersAsBase && border.length > 0) {
      border = drillPencilHole(
        border,
        p.holderShape,
        holeApothem,
        holeCenterX,
        totalWidth,
        holeY,
        holeZ,
        THREE.MathUtils.degToRad(p.tunnelRotationDeg)
      );
    }
  }

  // Limpieza final: soldar vértices casi-coincidentes en todos los cuerpos
  // (letras y borde), no solo los perforados — mejora la robustez de los
  // archivos STL/3MF/OBJ exportados en general.
  letters = letters.map((geo) => {
    const merged = mergeVertices(geo, 1e-5);
    merged.computeVertexNormals();
    return merged;
  });
  border = border.map((geo) => {
    const merged = mergeVertices(geo, 1e-5);
    merged.computeVertexNormals();
    return merged;
  });

  return { letters, totalWidth, border };
}
