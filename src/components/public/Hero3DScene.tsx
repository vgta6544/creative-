import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface Hero3DSceneProps {
  className?: string;
}

interface OrbitNode {
  mesh: THREE.Mesh;
  radius: number;
  speed: number;
  angle: number;
  inclination: number;
  verticalAmp: number;
  baseEmissive: number;
}

function detectSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(renderer);
  } catch {
    return false;
  }
}

export function Hero3DScene({ className = '' }: Hero3DSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let envRenderTarget: THREE.WebGLRenderTarget | null = null;
    let roomEnvironment: RoomEnvironment | null = null;
    let particleTexture: THREE.CanvasTexture | null = null;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;
    let disposed = false;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    try {
      // Probe WebGL context to detect software rasterizers before renderer init
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        probeCanvas.getContext('webgl2') ||
        probeCanvas.getContext('webgl');

      if (!probeGl) {
        setFallbackMode(true);
        return;
      }

      const isSoftwareGl = detectSoftwareRenderer(probeGl);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
      });
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();

      camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.set(0, 0.15, 6.7);

      // Studio environment reflections
      pmremGenerator = new THREE.PMREMGenerator(renderer);
      roomEnvironment = new RoomEnvironment();
      envRenderTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
      scene.environment = envRenderTarget.texture;

      // 3-Point Futuristic Studio Rig (Orange + Cyan + Warm Cream)
      const ambient = new THREE.AmbientLight('#181d2c', 0.75);
      scene.add(ambient);

      const orangeKeyLight = new THREE.DirectionalLight('#FF7138', 2.8);
      orangeKeyLight.position.set(4.5, 3.2, 4.2);
      scene.add(orangeKeyLight);

      const cyanRimLight = new THREE.DirectionalLight('#22D3EE', 2.5);
      cyanRimLight.position.set(-4.8, -2.2, 3.4);
      scene.add(cyanRimLight);

      const whiteTopFill = new THREE.DirectionalLight('#F5F0E8', 1.5);
      whiteTopFill.position.set(0.4, 5.2, 2.5);
      scene.add(whiteTopFill);

      // Master sculpture rig
      const sculptureGroup = new THREE.Group();
      scene.add(sculptureGroup);

      // 1. Inner obsidian faceted prism core
      const coreGeo = new THREE.IcosahedronGeometry(1.08, 1);
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: '#0D0E16',
        metalness: 0.78,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        reflectivity: 1.0,
        envMapIntensity: 1.55,
        flatShading: true,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      sculptureGroup.add(coreMesh);

      // 2. Inner glowing orange energy nucleus
      const innerNucleusGeo = new THREE.OctahedronGeometry(0.56, 0);
      const innerNucleusMat = new THREE.MeshStandardMaterial({
        color: '#FF7138',
        emissive: '#FF7138',
        emissiveIntensity: 1.15,
        metalness: 0.35,
        roughness: 0.25,
      });
      const innerNucleus = new THREE.Mesh(innerNucleusGeo, innerNucleusMat);
      sculptureGroup.add(innerNucleus);

      // 3. Cyan precision wireframe cage
      const cageGeo = new THREE.IcosahedronGeometry(1.25, 1);
      const cageMat = new THREE.MeshBasicMaterial({
        color: '#22D3EE',
        wireframe: true,
        transparent: true,
        opacity: 0.34,
      });
      const cageMesh = new THREE.Mesh(cageGeo, cageMat);
      sculptureGroup.add(cageMesh);

      // 4. Primary Electric Orange Orbital Ring
      const outerRingGeo = new THREE.TorusGeometry(2.04, 0.044, 24, 96);
      const outerRingMat = new THREE.MeshStandardMaterial({
        color: '#FF7138',
        emissive: '#FF7138',
        emissiveIntensity: 0.38,
        metalness: 0.86,
        roughness: 0.18,
      });
      const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRing.rotation.set(Math.PI * 0.32, Math.PI * 0.18, 0);
      sculptureGroup.add(outerRing);

      // 5. Secondary Cyan Orbital Ring
      const cyanRingGeo = new THREE.TorusGeometry(1.68, 0.032, 20, 84);
      const cyanRingMat = new THREE.MeshStandardMaterial({
        color: '#22D3EE',
        emissive: '#22D3EE',
        emissiveIntensity: 0.44,
        metalness: 0.88,
        roughness: 0.16,
      });
      const cyanRing = new THREE.Mesh(cyanRingGeo, cyanRingMat);
      cyanRing.rotation.set(-Math.PI * 0.38, Math.PI * 0.28, Math.PI * 0.12);
      sculptureGroup.add(cyanRing);

      // 6. Outer White Precision Equator Halo
      const haloGeo = new THREE.TorusGeometry(2.38, 0.015, 14, 96);
      const haloMat = new THREE.MeshStandardMaterial({
        color: '#F5F0E8',
        emissive: '#F5F0E8',
        emissiveIntensity: 0.18,
        metalness: 0.9,
        roughness: 0.22,
        transparent: true,
        opacity: 0.72,
      });
      const haloRing = new THREE.Mesh(haloGeo, haloMat);
      haloRing.rotation.set(Math.PI * 0.48, -Math.PI * 0.1, 0);
      sculptureGroup.add(haloRing);

      // 7. Interactive Orbiting Geometric Satellites
      const orbitNodes: OrbitNode[] = [];
      const satelliteSpecs = [
        { color: '#FF7138', size: 0.16, radius: 2.04, speed: 0.52, angle: 0.2, inc: 0.55, amp: 0.32 },
        { color: '#22D3EE', size: 0.14, radius: 1.72, speed: -0.68, angle: 1.9, inc: -0.62, amp: 0.28 },
        { color: '#F5F0E8', size: 0.12, radius: 2.38, speed: 0.38, angle: 3.4, inc: 0.24, amp: 0.22 },
        { color: '#FF7138', size: 0.13, radius: 1.92, speed: -0.45, angle: 4.5, inc: -0.42, amp: 0.35 },
        { color: '#22D3EE', size: 0.15, radius: 2.24, speed: 0.41, angle: 5.4, inc: 0.72, amp: 0.26 },
        { color: '#F5F0E8', size: 0.11, radius: 1.56, speed: 0.75, angle: 2.6, inc: -0.25, amp: 0.18 },
      ];

      const interactiveMeshes: THREE.Object3D[] = [coreMesh, cageMesh, outerRing, cyanRing];

      satelliteSpecs.forEach((spec, idx) => {
        const geo =
          idx % 2 === 0
            ? new THREE.OctahedronGeometry(spec.size, 0)
            : new THREE.BoxGeometry(spec.size * 1.35, spec.size * 1.35, spec.size * 1.35);
        const mat = new THREE.MeshStandardMaterial({
          color: spec.color,
          emissive: spec.color,
          emissiveIntensity: 0.45,
          metalness: 0.78,
          roughness: 0.2,
        });
        const mesh = new THREE.Mesh(geo, mat);
        sculptureGroup.add(mesh);
        interactiveMeshes.push(mesh);
        orbitNodes.push({
          mesh,
          radius: spec.radius,
          speed: spec.speed,
          angle: spec.angle,
          inclination: spec.inc,
          verticalAmp: spec.amp,
          baseEmissive: 0.45,
        });
      });

      // 8. Ambient Studio Particles
      const particleCanvas = document.createElement('canvas');
      particleCanvas.width = 64;
      particleCanvas.height = 64;
      const pCtx = particleCanvas.getContext('2d');
      if (pCtx) {
        const grad = pCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.35, 'rgba(255,255,255,0.65)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        pCtx.fillStyle = grad;
        pCtx.fillRect(0, 0, 64, 64);
      }
      particleTexture = new THREE.CanvasTexture(particleCanvas);

      const particleCount = isSoftwareGl ? 80 : 160;
      const positions = new Float32Array(particleCount * 3);
      const colors = new Float32Array(particleCount * 3);
      const cOrange = new THREE.Color('#FF7138');
      const cCyan = new THREE.Color('#22D3EE');
      const cWhite = new THREE.Color('#F5F0E8');

      for (let i = 0; i < particleCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const r = 2.4 + Math.random() * 2.4;
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi) - 0.3;

        const chosen = i % 3 === 0 ? cOrange : i % 3 === 1 ? cCyan : cWhite;
        colors[i * 3] = chosen.r;
        colors[i * 3 + 1] = chosen.g;
        colors[i * 3 + 2] = chosen.b;
      }

      const particleGeo = new THREE.BufferGeometry();
      particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const particleMat = new THREE.PointsMaterial({
        size: 0.085,
        map: particleTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const particlePoints = new THREE.Points(particleGeo, particleMat);
      scene.add(particlePoints);

      // Interaction state
      const pointerNdc = new THREE.Vector2(0, 0);
      const targetParallax = { x: 0, y: 0 };
      const currentParallax = { x: 0, y: 0 };
      const raycaster = new THREE.Raycaster();
      let isHovered = false;
      let pulseStrength = 0;
      let lastRaycastAt = 0;

      const handlePointerMove = (e: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        // Smooth global parallax relative to hero frame
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        targetParallax.x = THREE.MathUtils.clamp(nx, -1.2, 1.2);
        targetParallax.y = THREE.MathUtils.clamp(ny, -1.2, 1.2);

        const now = performance.now();
        if (
          now - lastRaycastAt > 60 &&
          nx >= -1 &&
          nx <= 1 &&
          ny >= -1 &&
          ny <= 1 &&
          camera
        ) {
          lastRaycastAt = now;
          pointerNdc.set(nx, ny);
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObjects(interactiveMeshes, false);
          isHovered = hits.length > 0;
        }
      };

      const triggerPulse = () => {
        pulseStrength = 1;
        setPulseCount((prev) => prev + 1);
      };

      const handleContextLost = (event: Event) => {
        event.preventDefault();
        if (rafId) cancelAnimationFrame(rafId);
        setFallbackMode(true);
      };

      const handleContextRestored = () => {
        setFallbackMode(false);
      };

      window.addEventListener('pointermove', handlePointerMove, { passive: true });
      container.addEventListener('pointerdown', triggerPulse);
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      // Responsive ResizeObserver
      resizeObserver = new ResizeObserver((entries) => {
        if (!renderer || !camera || disposed) return;
        for (const entry of entries) {
          const w = Math.max(entry.contentRect.width, 280);
          const h = Math.max(entry.contentRect.height, 280);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      });
      resizeObserver.observe(container);

      // Clock-driven animation loop
      const clock = new THREE.Clock();
      let firstFrameDone = false;

      const animate = () => {
        if (disposed || !renderer || !scene || !camera) return;
        rafId = requestAnimationFrame(animate);

        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();
        const speedFactor = prefersReducedMotion ? 0.18 : 1;

        pulseStrength = Math.max(0, pulseStrength - dt * 1.65);

        // Smooth damped parallax tilt
        currentParallax.x = THREE.MathUtils.lerp(currentParallax.x, targetParallax.x, 0.055);
        currentParallax.y = THREE.MathUtils.lerp(currentParallax.y, targetParallax.y, 0.055);

        sculptureGroup.rotation.y =
          elapsed * 0.22 * speedFactor + currentParallax.x * 0.42;
        sculptureGroup.rotation.x =
          Math.sin(elapsed * 0.35 * speedFactor) * 0.08 - currentParallax.y * 0.28;
        sculptureGroup.position.y = Math.sin(elapsed * 1.15 * speedFactor) * 0.1;

        // Pulse & hover scale energy
        const targetScale = 1 + pulseStrength * 0.14 + (isHovered ? 0.04 : 0);
        sculptureGroup.scale.setScalar(
          THREE.MathUtils.lerp(sculptureGroup.scale.x, targetScale, 0.1)
        );

        coreMesh.rotation.y -= dt * 0.35 * speedFactor;
        coreMesh.rotation.z += dt * 0.22 * speedFactor;

        cageMesh.rotation.y += dt * 0.28 * speedFactor;
        cageMesh.rotation.x -= dt * 0.18 * speedFactor;
        cageMat.opacity = 0.28 + pulseStrength * 0.45 + (isHovered ? 0.16 : 0);

        innerNucleus.rotation.x += dt * 0.9 * speedFactor;
        innerNucleus.rotation.y += dt * 1.1 * speedFactor;
        innerNucleusMat.emissiveIntensity =
          1.1 + Math.sin(elapsed * 2.4) * 0.22 + pulseStrength * 1.4;

        outerRing.rotation.z += dt * 0.42 * speedFactor;
        outerRingMat.emissiveIntensity = 0.35 + pulseStrength * 0.8 + (isHovered ? 0.22 : 0);

        cyanRing.rotation.z -= dt * 0.56 * speedFactor;
        cyanRingMat.emissiveIntensity = 0.42 + pulseStrength * 0.9 + (isHovered ? 0.25 : 0);

        haloRing.rotation.z += dt * 0.18 * speedFactor;

        // Orbiting satellites
        orbitNodes.forEach((node, idx) => {
          const a = node.angle + elapsed * node.speed * speedFactor;
          const x = Math.cos(a) * node.radius;
          const z = Math.sin(a) * node.radius;
          const y = Math.sin(a + node.inclination) * node.verticalAmp;
          node.mesh.position.set(x, y, z);
          node.mesh.rotation.x += dt * (0.9 + idx * 0.1) * speedFactor;
          node.mesh.rotation.y += dt * (1.1 + idx * 0.1) * speedFactor;
          const mat = node.mesh.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = node.baseEmissive + pulseStrength * 0.9;
        });

        particlePoints.rotation.y = elapsed * 0.04 * speedFactor + currentParallax.x * 0.08;
        particlePoints.rotation.x = -currentParallax.y * 0.06;

        renderer.render(scene, camera);

        if (!firstFrameDone) {
          firstFrameDone = true;
          setCanvasReady(true);
        }
      };

      animate();

      return () => {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        resizeObserver?.disconnect();
        window.removeEventListener('pointermove', handlePointerMove);
        container.removeEventListener('pointerdown', triggerPulse);

        if (renderer) {
          renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
          renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        }

        scene?.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
            obj.geometry?.dispose();
            const mat = obj.material;
            if (Array.isArray(mat)) {
              mat.forEach((m) => m.dispose());
            } else if (mat) {
              mat.dispose();
            }
          }
        });

        particleTexture?.dispose();
        envRenderTarget?.dispose();
        roomEnvironment?.dispose();
        pmremGenerator?.dispose();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentElement === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      setFallbackMode(true);
    }
  }, []);

  return (
    <div
      ref={containerRef}
      data-cursor-label={pulseCount > 0 ? 'Pulse Active' : 'Interactive 3D'}
      title="Move cursor to orbit · Click to trigger energy pulse"
      className={`relative w-full h-full min-h-[380px] sm:min-h-[460px] lg:min-h-[540px] select-none overflow-hidden touch-pan-y cursor-pointer ${className}`}
    >
      {/* Rich CSS + SVG futuristic blueprint backdrop (prevents any raw black loading void & serves as WebGL fallback) */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 pointer-events-none flex items-center justify-center transition-opacity duration-700 ${
          canvasReady && !fallbackMode ? 'opacity-30' : 'opacity-100'
        }`}
      >
        <div className="relative w-72 h-72 sm:w-96 sm:h-96 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_center,rgba(255,113,56,0.22)_0%,rgba(34,211,238,0.14)_45%,transparent_72%)] blur-2xl animate-pulse" />
          <svg
            viewBox="0 0 320 320"
            className="w-full h-full opacity-80"
            fill="none"
          >
            <circle
              cx="160"
              cy="160"
              r="128"
              stroke="#FF7138"
              strokeWidth="1.2"
              strokeDasharray="6 6"
              opacity="0.55"
            />
            <ellipse
              cx="160"
              cy="160"
              rx="140"
              ry="56"
              transform="rotate(-24 160 160)"
              stroke="#22D3EE"
              strokeWidth="1.4"
              opacity="0.7"
            />
            <ellipse
              cx="160"
              cy="160"
              rx="132"
              ry="50"
              transform="rotate(28 160 160)"
              stroke="#FF7138"
              strokeWidth="1.4"
              opacity="0.7"
            />
            <polygon
              points="160,84 226,122 226,198 160,236 94,198 94,122"
              stroke="#F5F0E8"
              strokeWidth="1.2"
              fill="rgba(13, 14, 22, 0.72)"
            />
            <polygon
              points="160,114 198,160 160,206 122,160"
              stroke="#22D3EE"
              strokeWidth="1.4"
              fill="rgba(255, 113, 56, 0.15)"
            />
          </svg>
        </div>
      </div>

      {/* Subtle ambient glow border frame */}
      <div
        aria-hidden="true"
        className="absolute inset-4 pointer-events-none border border-[#F5F0E8]/6 rounded-2xl"
      />
    </div>
  );
}
