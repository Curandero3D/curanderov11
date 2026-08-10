"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment, ContactShadows, Grid } from "@react-three/drei";
import { Suspense } from "react";
import { BuiltModel, ModelMeshes } from "./Model";

export default function Scene3D({
  model,
  colorHolder,
  colorText,
  colorBorder,
  onCanvasReady,
}: {
  model: BuiltModel | null;
  colorHolder: string;
  colorText: string;
  colorBorder: string;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
}) {
  return (
    <div className="h-full w-full rounded-xl2 overflow-hidden bg-gradient-to-b from-[#0e0f13] to-[#17181d] border border-line">
      <Canvas
        shadows
        camera={{ position: [60, 45, 60], fov: 35 }}
        onCreated={(state) => onCanvasReady?.(state.gl.domElement)}
      >
        <color attach="background" args={["#101116"]} />
        <ambientLight intensity={0.5} />
        <directionalLight
          position={[40, 60, 30]}
          intensity={1.4}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <Suspense fallback={null}>
          {model && (
            <ModelMeshes model={model} colorHolder={colorHolder} colorText={colorText} colorBorder={colorBorder} />
          )}
          <Environment preset="studio" />
        </Suspense>
        <ContactShadows position={[0, -12, 0]} opacity={0.5} scale={80} blur={2.5} far={20} />
        <Grid
          position={[0, -12, 0]}
          args={[200, 200]}
          cellColor="#2a2c33"
          sectionColor="#3a3d47"
          fadeDistance={120}
          infiniteGrid
        />
        <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={20} maxDistance={220} />
      </Canvas>
    </div>
  );
}
