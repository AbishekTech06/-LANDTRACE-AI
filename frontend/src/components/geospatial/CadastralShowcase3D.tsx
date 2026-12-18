import { useEffect, useRef, useState } from "react";
import { Compass, ShieldCheck } from "lucide-react";
import type { UserRole } from "../../services/api";

export type ShowcaseVariant = "login" | "register" | "recovery";

export interface CadastralShowcase3DProps {
  variant?: ShowcaseVariant;
  activeRole?: UserRole;
  stepActive?: 1 | 2;
}

interface VariantMeta {
  eyebrow: string;
  title: string;
  summary: string;
}

const VARIANT_META: Record<ShowcaseVariant, VariantMeta> = {
  login: {
    eyebrow: "ENCRYPTED REGISTRY SESSION",
    title: "Spatial Topology · SRID 4326",
    summary:
      "Access your Citizen Portfolio, upload Patta and Sale Deeds for Tamil/English OCR extraction, and verify boundaries in PostGIS.",
  },
  register: {
    eyebrow: "ROLE-SCOPED PROVISIONING",
    title: "Jurisdiction Parcel Index",
    summary:
      "Select your workspace role and jurisdiction to unlock PostGIS boundary validation, OCR review, and AI Land Intelligence.",
  },
  recovery: {
    eyebrow: "IDENTITY KEY RECOVERY",
    title: "Credential Verification Node",
    summary:
      "Re-establish encrypted session access safely without disturbing saved parcels, OCR extractions, or audit history.",
  },
};

function getFocusParcelIndex(
  variant: ShowcaseVariant,
  activeRole?: UserRole,
  stepActive?: 1 | 2
): number {
  if (variant === "register") {
    if (activeRole === "revenue_officer") return 1;
    if (activeRole === "administrator") return 2;
    return 0;
  }
  if (variant === "recovery") {
    return stepActive === 2 ? 2 : 1;
  }
  return 0;
}

export function CadastralShowcase3D({
  variant = "login",
  activeRole,
  stepActive,
}: CadastralShowcase3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const focusIndexRef = useRef<number>(getFocusParcelIndex(variant, activeRole, stepActive));
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    focusIndexRef.current = getFocusParcelIndex(variant, activeRole, stepActive);
  }, [variant, activeRole, stepActive]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (typeof window.WebGLRenderingContext === "undefined") return;
    if (typeof window.matchMedia === "function" && window.innerWidth < 1024) {
      return;
    }

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let disposed = false;
    let rafId = 0;
    let cleanupFns: Array<() => void> = [];

    const initThree = async () => {
      try {
        const THREE = await import("three");
        if (disposed || !canvas || !container) return;

        let renderer: import("three").WebGLRenderer;
        try {
          renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "high-performance",
          });
        } catch {
          return;
        }

        const context = renderer.getContext();
        if (!context) {
          renderer.dispose();
          return;
        }

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000, 0);

        const scene = new THREE.Scene();

        const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
        camera.position.set(6.2, 5.4, 7.2);
        camera.lookAt(0, 0.35, 0);

        // Forest & Gold architectural lighting for emerald & golden parcel slabs
        const ambient = new THREE.AmbientLight(0xf8faf5, 1.25);
        scene.add(ambient);

        const keyLight = new THREE.DirectionalLight(0xf5d77a, 1.75);
        keyLight.position.set(5, 9, 6);
        scene.add(keyLight);

        const fillLight = new THREE.DirectionalLight(0x10b981, 1.25);
        fillLight.position.set(-6, 4, -4);
        scene.add(fillLight);

        const rootGroup = new THREE.Group();
        scene.add(rootGroup);

        // Golden & Deep Forest architectural coordinate grid
        const grid = new THREE.GridHelper(11, 18, 0xd4af37, 0x164636);
        grid.position.y = -0.02;
        const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
        gridMats.forEach((m) => {
          m.transparent = true;
          m.opacity = 0.3;
        });
        rootGroup.add(grid);

        // Base plinth wireframe ring
        const ringGeo = new THREE.RingGeometry(4.2, 4.24, 64);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xd4af37,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.28,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.y = 0.01;
        rootGroup.add(ringMesh);

        // Helper to build extruded 3D cadastral parcel volumes
        const parcelSpecs: Array<{
          pts: Array<[number, number]>;
          depth: number;
          color: number;
          edgeColor: number;
          pinPos: [number, number];
        }> = [
          {
            // Verified Emerald primary parcel
            pts: [
              [-2.2, -0.4],
              [-0.35, -0.6],
              [-0.1, 1.15],
              [-1.95, 1.3],
            ],
            depth: 0.44,
            color: 0x10b981,
            edgeColor: 0x6ee7b7,
            pinPos: [-1.15, 0.35],
          },
          {
            // Adjacent Metallic Gold parcel with Champagne boundary
            pts: [
              [0.08, -0.52],
              [2.25, -0.25],
              [1.95, 1.35],
              [0.25, 1.1],
            ],
            depth: 0.34,
            color: 0xd4af37,
            edgeColor: 0xf5d77a,
            pinPos: [1.15, 0.42],
          },
          {
            // North Rich Emerald parcel with Golden boundary
            pts: [
              [-1.15, -2.15],
              [1.25, -2.0],
              [1.45, -0.78],
              [-0.95, -0.92],
            ],
            depth: 0.28,
            color: 0x059669,
            edgeColor: 0xd4af37,
            pinPos: [0.15, -1.45],
          },
          {
            // South Reference parcel with Champagne border
            pts: [
              [-1.35, 1.5],
              [1.05, 1.55],
              [1.2, 2.55],
              [-1.05, 2.45],
            ],
            depth: 0.2,
            color: 0x0b2b20,
            edgeColor: 0xf5d77a,
            pinPos: [-0.05, 2.0],
          },
        ];

        const parcelMeshes: Array<{
          mesh: import("three").Mesh;
          mat: import("three").MeshPhysicalMaterial;
          edgeMat: import("three").LineBasicMaterial;
          pinGroup: import("three").Group;
          beacon: import("three").Mesh;
          baseY: number;
        }> = [];

        const geometriesToDispose: import("three").BufferGeometry[] = [ringGeo];
        const materialsToDispose: import("three").Material[] = [ringMat];

        parcelSpecs.forEach((spec, idx) => {
          const shape = new THREE.Shape();
          spec.pts.forEach(([x, z], i) => {
            if (i === 0) shape.moveTo(x, z);
            else shape.lineTo(x, z);
          });
          shape.closePath();

          const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
            depth: spec.depth,
            bevelEnabled: true,
            bevelThickness: 0.03,
            bevelSize: 0.03,
            bevelSegments: 2,
          });
          extrudeGeo.rotateX(Math.PI / 2);

          const mat = new THREE.MeshPhysicalMaterial({
            color: spec.color,
            transparent: true,
            opacity: idx === focusIndexRef.current ? 0.56 : 0.34,
            roughness: 0.22,
            metalness: 0.12,
            emissive: spec.color,
            emissiveIntensity: idx === focusIndexRef.current ? 0.28 : 0.1,
          });

          const mesh = new THREE.Mesh(extrudeGeo, mat);
          mesh.position.y = spec.depth;
          rootGroup.add(mesh);

          const edgesGeo = new THREE.EdgesGeometry(extrudeGeo);
          const edgeMat = new THREE.LineBasicMaterial({
            color: spec.edgeColor,
            transparent: true,
            opacity: idx === focusIndexRef.current ? 0.95 : 0.6,
          });
          const edges = new THREE.LineSegments(edgesGeo, edgeMat);
          mesh.add(edges);

          // Floating vertical survey pin + beacon diamond
          const pinGroup = new THREE.Group();
          pinGroup.position.set(spec.pinPos[0], spec.depth + 0.04, spec.pinPos[1]);

          const stemGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8);
          const stemMat = new THREE.MeshBasicMaterial({
            color: spec.edgeColor,
            transparent: true,
            opacity: 0.75,
          });
          const stem = new THREE.Mesh(stemGeo, stemMat);
          stem.position.y = 0.36;
          pinGroup.add(stem);

          const beaconGeo = new THREE.OctahedronGeometry(0.13, 0);
          const beaconMat = new THREE.MeshStandardMaterial({
            color: spec.edgeColor,
            emissive: spec.color,
            emissiveIntensity: 0.85,
            roughness: 0.15,
            metalness: 0.3,
          });
          const beacon = new THREE.Mesh(beaconGeo, beaconMat);
          beacon.position.y = 0.82;
          pinGroup.add(beacon);

          rootGroup.add(pinGroup);

          geometriesToDispose.push(extrudeGeo, edgesGeo, stemGeo, beaconGeo);
          materialsToDispose.push(mat, edgeMat, stemMat, beaconMat);
          parcelMeshes.push({
            mesh,
            mat,
            edgeMat,
            pinGroup,
            beacon,
            baseY: spec.depth + 0.04,
          });
        });

        // Subtle sweeping champagne gold scan beam line across the grid
        const scanGeo = new THREE.PlaneGeometry(5.8, 0.08);
        const scanMat = new THREE.MeshBasicMaterial({
          color: 0xf5d77a,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
        });
        const scanBeam = new THREE.Mesh(scanGeo, scanMat);
        scanBeam.rotation.x = -Math.PI / 2;
        scanBeam.position.y = 0.03;
        rootGroup.add(scanBeam);
        geometriesToDispose.push(scanGeo);
        materialsToDispose.push(scanMat);

        const updateSize = () => {
          if (disposed) return;
          const rect = container.getBoundingClientRect();
          const w = Math.max(240, Math.round(rect.width));
          const h = Math.max(220, Math.round(rect.height));
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        };

        updateSize();

        const resizeObserver =
          typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateSize) : null;
        resizeObserver?.observe(container);

        let targetRotY = -0.35;
        let targetRotX = 0;

        const handlePointerMove = (e: PointerEvent) => {
          if (prefersReducedMotion) return;
          const rect = container.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const nx = (e.clientX - rect.left) / rect.width - 0.5;
          const ny = (e.clientY - rect.top) / rect.height - 0.5;
          targetRotY = -0.35 + nx * 0.24;
          targetRotX = ny * 0.09;
        };

        const handlePointerLeave = () => {
          targetRotY = -0.35;
          targetRotX = 0;
        };

        const handleContextLost = (e: Event) => {
          e.preventDefault();
          setWebglReady(false);
        };

        container.addEventListener("pointermove", handlePointerMove);
        container.addEventListener("pointerleave", handlePointerLeave);
        canvas.addEventListener("webglcontextlost", handleContextLost);

        const renderFrame = (timeSec: number) => {
          const focusIdx = focusIndexRef.current;

          if (!prefersReducedMotion) {
            const idleDrift = Math.sin(timeSec * 0.45) * 0.06;
            rootGroup.rotation.y += (targetRotY + idleDrift - rootGroup.rotation.y) * 0.06;
            rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.06;

            scanBeam.position.z = Math.sin(timeSec * 0.7) * 2.55;
            scanMat.opacity = 0.28 + (Math.cos(timeSec * 1.4) + 1) * 0.14;
          } else {
            rootGroup.rotation.y = -0.35;
            rootGroup.rotation.x = 0;
          }

          parcelMeshes.forEach((p, idx) => {
            const focused = idx === focusIdx;
            const targetOpacity = focused ? 0.58 : 0.3;
            const targetEmissive = focused ? 0.32 : 0.08;
            p.mat.opacity += (targetOpacity - p.mat.opacity) * 0.08;
            p.mat.emissiveIntensity += (targetEmissive - p.mat.emissiveIntensity) * 0.08;
            p.edgeMat.opacity += ((focused ? 0.98 : 0.55) - p.edgeMat.opacity) * 0.08;

            if (!prefersReducedMotion) {
              const bob = Math.sin(timeSec * 1.8 + idx * 1.4) * 0.07;
              p.pinGroup.position.y = p.baseY + (focused ? 0.12 : 0) + bob;
              p.beacon.rotation.y = timeSec * 1.1 + idx;
            } else {
              p.pinGroup.position.y = p.baseY + (focused ? 0.1 : 0);
            }
          });

          renderer.render(scene, camera);
        };

        // Initial render and reveal WebGL layer cleanly
        renderFrame(0);
        if (!disposed) {
          setWebglReady(true);
        }

        const startTime = performance.now();
        const tick = (now: number) => {
          if (disposed) return;
          if (!document.hidden && !prefersReducedMotion) {
            renderFrame((now - startTime) / 1000);
          }
          rafId = window.requestAnimationFrame(tick);
        };

        if (!prefersReducedMotion) {
          rafId = window.requestAnimationFrame(tick);
        }

        const handleVisibilityChange = () => {
          if (!document.hidden && !disposed && prefersReducedMotion) {
            renderFrame(0);
          }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);

        cleanupFns = [
          () => window.cancelAnimationFrame(rafId),
          () => resizeObserver?.disconnect(),
          () => container.removeEventListener("pointermove", handlePointerMove),
          () => container.removeEventListener("pointerleave", handlePointerLeave),
          () => canvas.removeEventListener("webglcontextlost", handleContextLost),
          () => document.removeEventListener("visibilitychange", handleVisibilityChange),
          () => {
            geometriesToDispose.forEach((g) => g.dispose());
            materialsToDispose.forEach((m) => m.dispose());
            renderer.dispose();
          },
        ];
      } catch {
        // Static Isometric 3D SVG fallback remains visible cleanly
      }
    };

    void initThree();

    return () => {
      disposed = true;
      cleanupFns.forEach((fn) => fn());
    };
  }, []);

  const meta = VARIANT_META[variant];
  const focusIdx = getFocusParcelIndex(variant, activeRole, stepActive);

  return (
    <>
      {/* Mobile (<1024px) sleek compact Forest & Gold brand bar */}
      <div className="lg:hidden lt-showcase-sapphire text-[#F8FAF5] px-4 py-3.5 border-b border-[#D4AF37]/25 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl bg-[#10B981] grid place-items-center text-[#042419] shadow-md shrink-0"
            aria-hidden="true"
          >
            <Compass size={18} />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm tracking-tight text-[#F8FAF5] truncate">LandTrace AI</div>
            <div className="text-[11px] text-[#F5D77A] truncate">Geospatial Land Intelligence</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#10B981]/15 border border-[#10B981]/35 text-[11px] font-semibold text-[#10B981] shrink-0">
          <ShieldCheck size={12} />
          SRID 4326
        </span>
      </div>

      {/* Desktop (lg+): Full-height Forest & Gold 3D Cadastral Showcase */}
      <div className="hidden lg:flex lt-showcase-sapphire text-[#F8FAF5] flex-col justify-between h-full p-8 xl:p-10 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 lt-showcase-grid opacity-70" aria-hidden="true" />

        {/* Top Brand Row */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl bg-[#10B981] grid place-items-center text-[#042419] shadow-lg"
              aria-hidden="true"
            >
              <Compass size={20} />
            </div>
            <div>
              <div className="font-bold text-base tracking-tight text-[#F8FAF5]">LandTrace AI</div>
              <div className="text-xs font-medium text-[#F5D77A]">Geospatial Land Intelligence</div>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#10B981]/15 border border-[#10B981]/35 text-xs font-semibold text-[#10B981]">
            <ShieldCheck size={13} />
            PostGIS Enabled
          </span>
        </div>

        {/* Centerpiece: 3D Extruded Parcel & Terrain Viewport (Zero tilted HTML text) */}
        <div className="relative z-10 my-6 flex-1 min-h-[340px] flex flex-col rounded-2xl border border-[#D4AF37]/25 bg-[#05150F]/80 backdrop-blur-md shadow-[0_24px_60px_-15px_rgba(2,10,7,0.85)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D4AF37]/15 flex items-center justify-between gap-2 bg-[#0B2B20]/45">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#D4AF37]">
                {meta.eyebrow}
              </div>
              <div className="text-xs font-semibold text-[#F8FAF5] truncate mt-0.5">{meta.title}</div>
            </div>
            <span className="font-mono text-[11px] font-semibold text-[#F5D77A] bg-[#D4AF37]/15 border border-[#D4AF37]/35 px-2.5 py-1 rounded-md shrink-0">
              WGS 84 · SRID 4326
            </span>
          </div>

          <div
            ref={containerRef}
            className="relative flex-1 min-h-[260px] flex items-center justify-center p-4"
          >
            {/* Precision Isometric 3D Vector Fallback (always ready under canvas & for headless/tests) */}
            <svg
              viewBox="0 0 500 300"
              width="100%"
              height="100%"
              role="img"
              aria-label="Animated cadastral survey parcel map illustration"
              className={`max-h-[290px] w-full transition-opacity duration-500 ${
                webglReady ? "opacity-0 pointer-events-none" : "opacity-100"
              }`}
            >
              <defs>
                <linearGradient id="sapphireParcelBlue" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="rgba(212, 175, 55, 0.45)" />
                  <stop offset="100%" stopColor="rgba(212, 175, 55, 0.14)" />
                </linearGradient>
                <linearGradient id="sapphireParcelEmerald" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="rgba(16, 185, 129, 0.52)" />
                  <stop offset="100%" stopColor="rgba(5, 150, 105, 0.18)" />
                </linearGradient>
                <linearGradient id="sapphireParcelCyan" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="rgba(245, 215, 122, 0.42)" />
                  <stop offset="100%" stopColor="rgba(212, 175, 55, 0.15)" />
                </linearGradient>
              </defs>

              {/* Wireframe isometric coordinate terrain */}
              <g stroke="rgba(212, 175, 55, 0.2)" strokeWidth="1" fill="none">
                <polygon points="250,36 450,136 250,236 50,136" />
                <line x1="150" y1="86" x2="350" y2="186" />
                <line x1="200" y1="61" x2="400" y2="161" />
                <line x1="100" y1="111" x2="300" y2="211" />
                <line x1="150" y1="186" x2="350" y2="86" />
                <line x1="100" y1="161" x2="300" y2="61" />
                <line x1="200" y1="211" x2="400" y2="111" />
              </g>

              {/* Parcel 1: Left Emerald Extruded Slab */}
              <g opacity={focusIdx === 0 ? 1 : 0.72}>
                <polygon
                  points="105,148 205,104 265,134 165,180"
                  fill="rgba(5, 150, 105, 0.35)"
                  stroke="#34d399"
                  strokeWidth="1.2"
                />
                <polygon
                  points="105,130 105,148 165,180 165,162"
                  fill="rgba(5, 150, 105, 0.45)"
                  stroke="#34d399"
                  strokeWidth="1.2"
                />
                <polygon
                  points="165,162 165,180 265,134 265,116"
                  fill="rgba(16, 185, 129, 0.3)"
                  stroke="#34d399"
                  strokeWidth="1.2"
                />
                <polygon
                  points="105,130 205,86 265,116 165,162"
                  fill="url(#sapphireParcelEmerald)"
                  stroke="#10B981"
                  strokeWidth="2"
                />
                <line x1="185" y1="124" x2="185" y2="76" stroke="#F5D77A" strokeWidth="1.5" />
                <circle cx="185" cy="72" r="5" fill="#10B981" stroke="#F5D77A" strokeWidth="2" />
              </g>

              {/* Parcel 2: Right Metallic Gold Extruded Slab */}
              <g opacity={focusIdx === 1 ? 1 : 0.78}>
                <polygon
                  points="278,138 358,102 418,132 338,168"
                  fill="rgba(212, 175, 55, 0.28)"
                  stroke="#D4AF37"
                  strokeWidth="1.2"
                />
                <polygon
                  points="278,122 278,138 338,168 338,152"
                  fill="rgba(180, 145, 35, 0.4)"
                  stroke="#D4AF37"
                  strokeWidth="1.2"
                />
                <polygon
                  points="338,152 338,168 418,132 418,116"
                  fill="rgba(245, 215, 122, 0.25)"
                  stroke="#D4AF37"
                  strokeWidth="1.2"
                />
                <polygon
                  points="278,122 358,86 418,116 338,152"
                  fill="url(#sapphireParcelBlue)"
                  stroke="#F5D77A"
                  strokeWidth="2"
                />
                <line x1="348" y1="119" x2="348" y2="75" stroke="#F5D77A" strokeWidth="1.5" />
                <circle cx="348" cy="71" r="4.5" fill="#D4AF37" stroke="#F5D77A" strokeWidth="2" />
              </g>

              {/* Parcel 3: North Champagne Gold Extruded Slab */}
              <g opacity={focusIdx === 2 ? 1 : 0.76}>
                <polygon
                  points="214,88 286,56 346,84 274,116"
                  fill="url(#sapphireParcelCyan)"
                  stroke="#D4AF37"
                  strokeWidth="1.8"
                />
                <line x1="280" y1="86" x2="280" y2="48" stroke="#F5D77A" strokeWidth="1.5" />
                <circle cx="280" cy="44" r="4.5" fill="#F5D77A" stroke="#F8FAF5" strokeWidth="2" />
              </g>

              {/* Parcel 4: South Rich Green Boundary Pad */}
              <polygon
                points="178,194 268,154 328,184 238,224"
                fill="rgba(11, 43, 32, 0.55)"
                stroke="#D4AF37"
                strokeWidth="1.5"
              />
            </svg>

            {/* Real WebGL Three.js Canvas Overlay */}
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className={`absolute inset-0 w-full h-full block transition-opacity duration-500 ${
                webglReady ? "opacity-100" : "opacity-0 pointer-events-none"
              }`}
            />

            {/* Crisp un-tilted flat legend strip inside stage bottom */}
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#071D16]/85 border border-[#10B981]/35 text-[#10B981] font-medium">
                <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                Verified Parcel Geometry
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#071D16]/85 border border-[#D4AF37]/35 text-[#F5D77A] font-mono">
                GIST · UTM Area
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Un-tilted Crisp Telemetry Strip */}
        <div className="relative z-10 space-y-3.5">
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#0B2B20]/75 border border-[#D4AF37]/25 backdrop-blur-sm">
              <div className="text-[11px] text-[#A7B8AC]">Security</div>
              <div className="font-semibold text-[#F8FAF5] mt-0.5">Argon2id + JWT</div>
            </div>
            <div className="p-3 rounded-xl bg-[#0B2B20]/75 border border-[#10B981]/30 backdrop-blur-sm">
              <div className="text-[11px] text-[#A7B8AC]">Database</div>
              <div className="font-semibold text-[#10B981] mt-0.5">PostGIS SRID 4326</div>
            </div>
            <div className="p-3 rounded-xl bg-[#0B2B20]/75 border border-[#D4AF37]/25 backdrop-blur-sm">
              <div className="text-[11px] text-[#A7B8AC]">Document OCR</div>
              <div className="font-semibold text-[#F5D77A] mt-0.5">Tamil &amp; English</div>
            </div>
          </div>

          <p className="text-xs text-[#A7B8AC] leading-relaxed">{meta.summary}</p>
        </div>
      </div>
    </>
  );
}
