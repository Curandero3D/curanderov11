import * as THREE from "three";
import { DesignParams } from "./types";

/** Radio del soporte en función del ángulo, para círculo o hexágono regular. */
export function radiusAt(shape: "hex" | "round", angleRad: number, apothem: number): number {
  if (shape === "round") return apothem;
  const seg = Math.PI / 3; // 60°
  let a = angleRad % seg;
  if (a < 0) a += seg;
  const rel = a - seg / 2;
  return apothem / Math.cos(rel);
}

export interface HolderResult {
  geometry: THREE.BufferGeometry;
  outerApothem: number; // radio (aprox) útil para posicionar el texto encima
}

/** Construye solo la forma 2D de la sección transversal (círculo/hex, abierta o cerrada). */
function buildCrossSectionShape(p: DesignParams): { shape: THREE.Shape; outerApothem: number } {
  const innerApothem = p.pencilDiameter / 2 + p.clearance;
  const outerApothem = innerApothem + p.wallThickness;

  const openingRad = p.closedRing ? 0 : THREE.MathUtils.degToRad(p.openingAngleDeg);
  const thetaStart = -Math.PI / 2 + openingRad / 2;
  const sweep = Math.PI * 2 - openingRad;

  const steps = p.holderShape === "hex" ? 96 : 128;

  const shape = new THREE.Shape();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const theta = thetaStart + t * sweep;
    const r = radiusAt(p.holderShape, theta, outerApothem);
    const x = r * Math.cos(theta);
    const y = r * Math.sin(theta);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const theta = thetaStart + t * sweep;
    const r = radiusAt(p.holderShape, theta, innerApothem);
    const x = r * Math.cos(theta);
    const y = r * Math.sin(theta);
    shape.lineTo(x, y);
  }
  shape.closePath();

  return { shape, outerApothem };
}

/**
 * Construye el soporte completo (tubo/clip de un solo tramo, del largo total)
 * y lo extruye a lo largo del eje X, centrado en el origen.
 */
export function buildHolderGeometry(p: DesignParams): HolderResult {
  const { shape, outerApothem } = buildCrossSectionShape(p);

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: p.holderLength,
    bevelEnabled: p.chamfer,
    bevelThickness: p.chamfer ? 0.4 : 0,
    bevelSize: p.chamfer ? 0.4 : 0,
    bevelSegments: 2,
    curveSegments: 1,
  };

  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geometry.rotateY(Math.PI / 2);
  geometry.translate(-p.holderLength / 2, 0, 0);
  geometry.computeVertexNormals();

  return { geometry, outerApothem };
}

/**
 * Construye un prisma sólido (hexagonal o redondo, según `shapeType`) del
 * tamaño del lápiz, orientado a lo largo del eje X. Se usa como "herramienta"
 * para restar (perforar) el túnel real del lápiz en el modo "letras como base",
 * respetando la forma real del lápiz en vez de un simple cilindro.
 */
export function buildPencilToolGeometry(
  shapeType: "hex" | "round",
  apothem: number,
  centerX: number,
  length: number,
  y: number,
  z: number,
  rotationRad = 0
): THREE.BufferGeometry {
  const steps = shapeType === "hex" ? 48 : 96;
  const cosR = Math.cos(rotationRad);
  const sinR = Math.sin(rotationRad);
  const shape = new THREE.Shape();
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const r = radiusAt(shapeType, theta, apothem);
    const x0 = r * Math.cos(theta);
    const y0 = r * Math.sin(theta);
    // Giro rígido del perfil sobre su propio eje (solo tiene efecto visible en hex).
    const x = x0 * cosR - y0 * sinR;
    const yy = x0 * sinR + y0 * cosR;
    if (i === 0) shape.moveTo(x, yy);
    else shape.lineTo(x, yy);
  }
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geometry.rotateY(Math.PI / 2);
  // El eje ya queda alineado a X y arrancando en 0; lo centramos y lo llevamos a su lugar.
  geometry.translate(centerX - length / 2, y, z);
  return geometry;
}
