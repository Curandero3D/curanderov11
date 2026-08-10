import * as THREE from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { OBJExporter } from "three/examples/jsm/exporters/OBJExporter.js";
import JSZip from "jszip";
import { saveAs } from "file-saver";

export interface ExportBody {
  name: string;
  geometry: THREE.BufferGeometry;
  colorHex: string; // "#rrggbb"
}

function groupFromBodies(bodies: ExportBody[]): THREE.Group {
  const group = new THREE.Group();
  bodies.forEach((b) => {
    const mat = new THREE.MeshStandardMaterial({ color: b.colorHex });
    const mesh = new THREE.Mesh(b.geometry, mat);
    mesh.name = b.name;
    group.add(mesh);
  });
  return group;
}

export function exportSTL(bodies: ExportBody[], filename: string) {
  const group = groupFromBodies(bodies);
  const exporter = new STLExporter();
  const result = exporter.parse(group, { binary: true }) as unknown as DataView;
  const blob = new Blob([result as any], { type: "application/octet-stream" });
  saveAs(blob, filename.endsWith(".stl") ? filename : `${filename}.stl`);
}

export function exportOBJ(bodies: ExportBody[], filename: string) {
  const group = groupFromBodies(bodies);
  const exporter = new OBJExporter();
  const result = exporter.parse(group);
  const blob = new Blob([result], { type: "text/plain" });
  saveAs(blob, filename.endsWith(".obj") ? filename : `${filename}.obj`);
}

function hexToFloatRGB(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16) / 255;
  const g = parseInt(h.substring(2, 4), 16) / 255;
  const b = parseInt(h.substring(4, 6), 16) / 255;
  return [r, g, b];
}

/**
 * Exportador 3MF minimalista: cada cuerpo se guarda como <object> independiente
 * con su propio color (basematerial), y todos se colocan como <item> en el build.
 * Bambu Studio interpreta cada objeto/color como una región para AMS.
 */
export async function export3MF(bodies: ExportBody[], filename: string) {
  const zip = new JSZip();

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
</Types>`
  );

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`
  );

  let baseMaterials = "";
  let objects = "";
  let buildItems = "";
  let objectId = 2; // id 1 reservado para el bloque de materiales

  bodies.forEach((body, idx) => {
    const [r, g, b] = hexToFloatRGB(body.colorHex);
    const toHex2 = (v: number) => Math.round(v * 255).toString(16).padStart(2, "0");
    const displayColor = `#${toHex2(r)}${toHex2(g)}${toHex2(b)}FF`;
    baseMaterials += `<base name="${body.name}" displaycolor="${displayColor}"/>\n`;

    const pos = body.geometry.attributes.position;
    const index = body.geometry.index;
    let verticesXml = "";
    for (let i = 0; i < pos.count; i++) {
      verticesXml += `<vertex x="${pos.getX(i).toFixed(4)}" y="${pos.getY(i).toFixed(4)}" z="${pos.getZ(i).toFixed(4)}"/>\n`;
    }
    let trianglesXml = "";
    if (index) {
      for (let i = 0; i < index.count; i += 3) {
        trianglesXml += `<triangle v1="${index.getX(i)}" v2="${index.getX(i + 1)}" v3="${index.getX(i + 2)}" pid="1" p1="${idx}"/>\n`;
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        trianglesXml += `<triangle v1="${i}" v2="${i + 1}" v3="${i + 2}" pid="1" p1="${idx}"/>\n`;
      }
    }

    objects += `<object id="${objectId}" type="model" name="${body.name}">
  <mesh>
    <vertices>${verticesXml}</vertices>
    <triangles>${trianglesXml}</triangles>
  </mesh>
</object>\n`;

    buildItems += `<item objectid="${objectId}"/>\n`;
    objectId++;
  });

  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="es" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <resources>
    <basematerials id="1">
      ${baseMaterials}
    </basematerials>
    ${objects}
  </resources>
  <build>
    ${buildItems}
  </build>
</model>`;

  zip.file("3D/3dmodel.model", modelXml);

  const blob = await zip.generateAsync({ type: "blob" });
  saveAs(blob, filename.endsWith(".3mf") ? filename : `${filename}.3mf`);
}
