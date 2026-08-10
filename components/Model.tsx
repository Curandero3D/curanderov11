"use client";

import { useMemo } from "react";
import * as THREE from "three";
import opentype from "opentype.js";
import { DesignParams } from "@/lib/types";
import { buildHolderGeometry } from "@/lib/holderGeometry";
import { buildTextAndBorder } from "@/lib/textGeometry";

export interface BuiltModel {
  holder: THREE.BufferGeometry | null; // null en modo "letras como base" (no hay tubo largo)
  letters: THREE.BufferGeometry[];
  border: THREE.BufferGeometry[];
}

export function useBuiltModel(params: DesignParams, font: opentype.Font | null): BuiltModel | null {
  return useMemo(() => {
    if (!font) return null;
    try {
      // En modo "letras como base" no se construye el tubo largo: cada letra se
      // extruye con cuerpo propio y se le perfora el túnel del lápiz (ver
      // buildTextAndBorder).
      const { geometry: holderGeo, outerApothem } = buildHolderGeometry(params);
      const { letters, border } = buildTextAndBorder(font, params, outerApothem);
      const holder = params.lettersAsBase ? null : holderGeo;
      return { holder, letters, border };
    } catch (e) {
      console.error("Error generando geometría", e);
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    font,
    params.text,
    params.textCase,
    params.letterSpacing,
    params.autoCenter,
    params.letterHeight,
    params.letterThickness,
    params.letterWidthScale,
    params.autoScaleToFit,
    params.engraveMode,
    params.borderEnabled,
    params.borderStyle,
    params.borderThickness,
    params.borderMargin,
    params.holderShape,
    params.closedRing,
    params.lettersAsBase,
    params.pencilDiameter,
    params.clearance,
    params.wallThickness,
    params.holderLength,
    params.openingAngleDeg,
    params.filletRadius,
    params.chamfer,
    params.textHeightOffset,
    params.textDepthOffset,
    params.borderHeightOffset,
    params.borderDepthOffset,
    params.tunnelHeightOffset,
    params.tunnelDepthOffset,
    params.tunnelRotationDeg,
    params.letterOffsets,
  ]);
}

export function ModelMeshes({
  model,
  colorHolder,
  colorText,
  colorBorder,
}: {
  model: BuiltModel;
  colorHolder: string;
  colorText: string;
  colorBorder: string;
}) {
  return (
    <group>
      {model.holder && (
        <mesh geometry={model.holder} castShadow receiveShadow>
          <meshStandardMaterial color={colorHolder} roughness={0.55} metalness={0.05} />
        </mesh>
      )}
      {model.letters.map((geo, i) => (
        <mesh key={i} geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial color={colorText} roughness={0.35} metalness={0.1} />
        </mesh>
      ))}
      {model.border.map((geo, i) => (
        <mesh key={i} geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial color={colorBorder} roughness={0.45} metalness={0.05} />
        </mesh>
      ))}
    </group>
  );
}
