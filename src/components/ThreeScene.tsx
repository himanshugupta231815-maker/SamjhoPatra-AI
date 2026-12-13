import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  STICKER_ICON_NAMES,
  createHeadlineTextures,
  createStickerTexturePair,
  type StickerTexturePair,
} from '../three/stickerTextures';
import {
  clampOrbitAngles,
  computeHeroScrollTransform,
  computeOrbitCameraPosition,
  computeViewportMetrics,
  stepSpring2D,
  type Spring2DState,
} from '../utils/hackathonLogic';

interface ThreeSceneProps {
  opacity: number;
  reducedMotion: boolean;
}

interface HeroStickerEntry {
  group: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
  spinSpeed: number;
  tumbleSpeed: number;
  bobAmp: number;
  bobSpeed: number;
  phase: number;
  spreadDirX: number;
  spreadDirY: number;
}

interface MarginStickerEntry {
  group: THREE.Group;
  side: -1 | 1;
  docFraction: number;
  baseRotZ: number;
  phase: number;
  bobSpeed: number;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function ThreeScene({ opacity, reducedMotion }: ThreeSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    document.documentElement.classList.toggle('is-swgl', isSoftwareGl);

    const fov = 45;
    const camZ = 14;
    const readViewportMetrics = () =>
      computeViewportMetrics(
        mount.clientWidth || window.innerWidth,
        mount.clientHeight || window.innerHeight,
        fov,
        camZ,
      );

    let metrics = readViewportMetrics();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(metrics.width, metrics.height);
    renderer.setClearColor(0x000000, 0);

    const domEl = renderer.domElement;
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    domEl.style.display = 'block';
    mount.appendChild(domEl);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, metrics.aspect, 0.1, 140);
    camera.position.set(0, 0, camZ);

    // Studio environment & warm/cool lighting
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xd6e0c8, 0x1b2420, 0.85);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff4d6, 1.15);
    keyLight.position.set(6, 9, 12);
    scene.add(keyLight);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Shared geometries & disposables
    const disposables: { dispose: () => void }[] = [envTex];

    let ppu = metrics.ppu;
    let visibleHeight = metrics.visibleHeight;
    let visibleWidth = metrics.visibleWidth;

    // 1. Extruded 3D Hero Headline (15 stacked Z planes)
    const headlineGroup = new THREE.Group();
    const headlinePlaneW = metrics.headlinePlaneW;
    const headlinePlaneH = metrics.headlinePlaneH;
    const headlineGeo = new THREE.PlaneGeometry(headlinePlaneW, headlinePlaneH);
    disposables.push(headlineGeo);

    let headlineTextures = createHeadlineTextures(maxAniso);
    const headlineMats: THREE.MeshBasicMaterial[] = [];

    const buildHeadlineMaterials = (texSet: ReturnType<typeof createHeadlineTextures>) => {
      const matFront = new THREE.MeshBasicMaterial({
        map: texSet.front,
        transparent: true,
        depthWrite: true,
        alphaTest: 0.28,
        side: THREE.DoubleSide,
      });
      const matSage = new THREE.MeshBasicMaterial({
        map: texSet.sage,
        transparent: true,
        depthWrite: true,
        alphaTest: 0.28,
        side: THREE.DoubleSide,
      });
      const matMoss = new THREE.MeshBasicMaterial({
        map: texSet.moss,
        transparent: true,
        depthWrite: true,
        alphaTest: 0.28,
        side: THREE.DoubleSide,
      });
      const matDeep = new THREE.MeshBasicMaterial({
        map: texSet.deep,
        transparent: true,
        depthWrite: true,
        alphaTest: 0.28,
        side: THREE.DoubleSide,
      });
      return { matFront, matSage, matMoss, matDeep };
    };

    const { matFront, matSage, matMoss, matDeep } = buildHeadlineMaterials(headlineTextures);
    headlineMats.push(matFront, matSage, matMoss, matDeep);

    // 24 thick extruded Z layers for sculptural 3D depth visible from every angle
    const extrusionCount = 24;
    const layerStep = 0.036;
    const halfDepth = ((extrusionCount - 1) * layerStep) / 2;
    for (let i = extrusionCount - 1; i >= 0; i--) {
      const mat =
        i === 0
          ? matFront
          : i >= extrusionCount - 5
            ? matDeep
            : i % 2 === 1
              ? matSage
              : matMoss;
      const mesh = new THREE.Mesh(headlineGeo, mat);
      mesh.position.z = halfDepth - i * layerStep;
      headlineGroup.add(mesh);
    }
    // Keep the decorative 3D title in the open space above the app copy.
    // The previous center placement put it directly behind the real heading.
    const headlineScale = 0.86;
    headlineGroup.position.set(0, metrics.visibleHeight * 0.28, 0.75);
    headlineGroup.scale.setScalar(headlineScale);
    worldGroup.add(headlineGroup);

    // Refresh headline canvas once Bricolage Grotesque finishes loading
    let disposed = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        const fresh = createHeadlineTextures(maxAniso);
        const oldSet = headlineTextures;
        headlineTextures = fresh;
        matFront.map = fresh.front;
        matFront.needsUpdate = true;
        matSage.map = fresh.sage;
        matSage.needsUpdate = true;
        matMoss.map = fresh.moss;
        matMoss.needsUpdate = true;
        matDeep.map = fresh.deep;
        matDeep.needsUpdate = true;
        oldSet.front.dispose();
        oldSet.sage.dispose();
        oldSet.moss.dispose();
        oldSet.deep.dispose();
      });
    }

    // 2. Cardboard Die-Cut Sticker Library (17 icons, 4 Z layers per sticker)
    const stickerPairs: StickerTexturePair[] = STICKER_ICON_NAMES.map((name) =>
      createStickerTexturePair(name, maxAniso),
    );
    const stickerFrontMats = stickerPairs.map((pair) => {
      const m = new THREE.MeshStandardMaterial({
        map: pair.front,
        transparent: true,
        alphaTest: 0.25,
        roughness: 0.62,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      disposables.push(pair.front, m);
      return m;
    });
    const stickerEdgeMats = stickerPairs.map((pair) => {
      const m = new THREE.MeshStandardMaterial({
        map: pair.edge,
        transparent: true,
        alphaTest: 0.25,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
      });
      disposables.push(pair.edge, m);
      return m;
    });

    const stickerGeo = new THREE.PlaneGeometry(1, 1);
    disposables.push(stickerGeo);

    const createCardboardSticker = (iconIdx: number, scale: number): THREE.Group => {
      const g = new THREE.Group();
      const frontMesh = new THREE.Mesh(stickerGeo, stickerFrontMats[iconIdx]);
      frontMesh.position.z = 0.05;
      g.add(frontMesh);

      const depths = [0.025, 0, -0.025, -0.05, -0.075];
      for (const dz of depths) {
        const layer = new THREE.Mesh(stickerGeo, stickerEdgeMats[iconIdx]);
        layer.position.z = dz;
        g.add(layer);
      }
      const backMesh = new THREE.Mesh(stickerGeo, stickerFrontMats[iconIdx]);
      backMesh.position.z = -0.1;
      g.add(backMesh);

      g.scale.setScalar(scale);
      return g;
    };

    const rand = seededRand(20260501);

    // 3. Place 60 Hero Field Stickers (bold cardboard die-cuts tumbling in 3D depth)
    const heroStickersGroup = new THREE.Group();
    worldGroup.add(heroStickersGroup);
    const heroStickers: HeroStickerEntry[] = [];
    for (let i = 0; i < 60; i++) {
      const iconIdx = i % STICKER_ICON_NAMES.length;
      const angle = (i / 60) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const ring = 0.72 + rand() * 0.85;
      const rx = Math.max(visibleWidth * 0.45, 6.2);
      const ry = Math.max(visibleHeight * 0.45, 4.0);
      let bx = Math.cos(angle) * rx * ring;
      let by = Math.sin(angle) * ry * ring + 0.25;

      // Keep the logo, hero copy, buttons, and language row clear of stickers.
      const copySafeHalfWidth = Math.min(metrics.width * 0.46, 620) / metrics.ppu;
      const copySafeOffset = copySafeHalfWidth + Math.max(1.3, metrics.visibleHeight * 0.1);
      const insideCopyBand = by > 0.35 - metrics.visibleHeight * 0.48
        && by < 0.35 + metrics.visibleHeight * 0.52;
      if (Math.abs(bx) < copySafeHalfWidth && insideCopyBand) {
        bx += bx >= 0 ? copySafeOffset : -copySafeOffset;
      }

      const bz = -1.4 - rand() * 6.8 + (i % 7 === 0 ? 3.2 : 0);
      const scale = 0.92 + rand() * 0.68;
      const g = createCardboardSticker(iconIdx, scale);
      const baseRotX = (rand() - 0.5) * 0.85;
      const baseRotY = (rand() - 0.5) * 1.15;
      const baseRotZ = (rand() - 0.5) * 0.9;
      g.position.set(bx, by, bz);
      g.rotation.set(baseRotX, baseRotY, baseRotZ);
      heroStickersGroup.add(g);

      const len = Math.hypot(bx, by) || 1;
      heroStickers.push({
        group: g,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        baseRotX,
        baseRotY,
        baseRotZ,
        spinSpeed: (rand() - 0.5) * 0.48,
        tumbleSpeed: 0.35 + rand() * 0.55,
        bobAmp: 0.14 + rand() * 0.2,
        bobSpeed: 0.75 + rand() * 1.05,
        phase: rand() * Math.PI * 2,
        spreadDirX: bx / len,
        spreadDirY: by / len,
      });
    }

    // 4. Place 28 Margin Stickers down the full document height
    const marginStickers: MarginStickerEntry[] = [];
    const marginGroup = new THREE.Group();
    scene.add(marginGroup);

    const layoutMarginStickers = () => {
      metrics = readViewportMetrics();
      const vpW = metrics.width;
      const vpH = metrics.height;
      ppu = metrics.ppu;
      visibleHeight = metrics.visibleHeight;
      visibleWidth = metrics.visibleWidth;

      const docHeight = Math.max(document.documentElement.scrollHeight, vpH * 6);

      // Hide margin stickers on narrow screens where there is no cream gutter
      const showMargins = vpW >= 1220;
      marginGroup.visible = showMargins;
      if (!showMargins) return;

      const gutterEdgeX = Math.max((1080 / 2 + 120) / ppu, visibleWidth * 0.44);
      const startY = -(vpH * 1.25) / ppu;
      const endY = -(docHeight - vpH * 0.75) / ppu;

      marginStickers.forEach((entry, idx) => {
        const y = THREE.MathUtils.lerp(startY, endY, entry.docFraction);
        const jitterX = Math.sin(idx * 2.1) * 0.35;
        entry.group.position.set(entry.side * (gutterEdgeX + jitterX), y, -0.6 - (idx % 3) * 0.45);
      });
    };

    for (let i = 0; i < 28; i++) {
      const iconIdx = (i * 3 + 2) % STICKER_ICON_NAMES.length;
      const scale = 0.78 + (i % 4) * 0.12;
      const g = createCardboardSticker(iconIdx, scale);
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const baseRotZ = side * -0.18 + (rand() - 0.5) * 0.35;
      g.rotation.set(0, side * -0.22, baseRotZ);
      marginGroup.add(g);

      marginStickers.push({
        group: g,
        side,
        docFraction: i / 27,
        baseRotZ,
        phase: i * 0.72,
        bobSpeed: 0.7 + (i % 5) * 0.14,
      });
    }

    layoutMarginStickers();

    // Pointer spring state (K=16, D=5.2) + interactive drag-to-orbit camera angles
    let targetPtrX = 0;
    let targetPtrY = 0;
    let spring: Spring2DState = { x: 0, y: 0, vx: 0, vy: 0 };

    // Signature slightly angled 3D view matching reference, plus user drag orbit
    const DEFAULT_ORBIT_YAW = -0.18;
    const DEFAULT_ORBIT_PITCH = 0.08;
    let targetOrbitYaw = DEFAULT_ORBIT_YAW;
    let targetOrbitPitch = DEFAULT_ORBIT_PITCH;
    let orbitSpring: Spring2DState = { x: DEFAULT_ORBIT_YAW, y: DEFAULT_ORBIT_PITCH, vx: 0, vy: 0 };

    let isDraggingHero = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartYaw = DEFAULT_ORBIT_YAW;
    let dragStartPitch = DEFAULT_ORBIT_PITCH;

    const isInteractiveTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(target.closest('button, a, input, textarea, select, [role="dialog"]'));
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (isInteractiveTarget(e.target)) return;
      const heroEl = document.getElementById('hero');
      if (!heroEl || !(e.target instanceof Node) || !heroEl.contains(e.target)) return;
      isDraggingHero = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartYaw = targetOrbitYaw;
      dragStartPitch = targetOrbitPitch;
    };

    const onPointerMove = (e: PointerEvent) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      targetPtrX = (e.clientX / w - 0.5) * 2;
      targetPtrY = (e.clientY / h - 0.5) * 2;

      if (isDraggingHero) {
        const dx = (e.clientX - dragStartX) / Math.max(320, w * 0.55);
        const dy = (e.clientY - dragStartY) / Math.max(260, h * 0.55);
        const clamped = clampOrbitAngles(dragStartYaw - dx * 1.45, dragStartPitch + dy * 0.95);
        targetOrbitYaw = clamped.yaw;
        targetOrbitPitch = clamped.pitch;
      }
    };

    const onPointerUp = () => {
      isDraggingHero = false;
    };

    const onDoubleClick = (e: MouseEvent) => {
      if (isInteractiveTarget(e.target)) return;
      const heroEl = document.getElementById('hero');
      if (!heroEl || !(e.target instanceof Node) || !heroEl.contains(e.target)) return;
      targetOrbitYaw = DEFAULT_ORBIT_YAW;
      targetOrbitPitch = DEFAULT_ORBIT_PITCH;
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('dblclick', onDoubleClick, { passive: true });

    let smoothScrollY = window.scrollY;
    let lastWidth = metrics.width;
    let lastHeight = metrics.height;
    const onResize = () => {
      const next = readViewportMetrics();
      if (next.width !== lastWidth || next.height !== lastHeight) {
        lastWidth = next.width;
        lastHeight = next.height;
        camera.aspect = next.aspect;
        camera.updateProjectionMatrix();
        renderer.setSize(next.width, next.height);
        renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      }
      layoutMarginStickers();
        headlineGroup.scale.setScalar((next.headlinePlaneW / headlinePlaneW) * headlineScale);
        headlineGroup.position.y = next.visibleHeight * 0.28;
    };
    window.addEventListener('resize', onResize);

    const resizeObserver = new ResizeObserver(() => onResize());
    resizeObserver.observe(document.body);
    resizeObserver.observe(mount);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    domEl.addEventListener('webglcontextlost', onContextLost);

    // Pre-warm shaders on GPU only
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    const renderFrame = (now: number) => {
      if (disposed) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsed = now / 1000;
      const isReduced = reducedMotionRef.current;

      // Smooth scroll camera (snap on large jumps or software WebGL for crisp alignment)
      const safeVpH = Math.max(1, window.innerHeight || metrics.height);
      const targetScroll = window.scrollY;
      const largeJump = Math.abs(targetScroll - smoothScrollY) > safeVpH * 0.9;
      smoothScrollY =
        isReduced || isSoftwareGl || largeJump
          ? targetScroll
          : THREE.MathUtils.damp(smoothScrollY, targetScroll, 14, dt);

      const baseCamY = ppu > 0 ? -smoothScrollY / ppu : 0;

      // Spring-damped pointer parallax & interactive multi-angle orbit (K=16, D=5.2)
      if (!isReduced) {
        spring = stepSpring2D(spring, targetPtrX, targetPtrY, dt, 16, 5.2);
        orbitSpring = stepSpring2D(orbitSpring, targetOrbitYaw, targetOrbitPitch, dt, 18, 6.2);
      } else {
        spring = { x: 0, y: 0, vx: 0, vy: 0 };
        orbitSpring = { x: DEFAULT_ORBIT_YAW, y: DEFAULT_ORBIT_PITCH, vx: 0, vy: 0 };
      }

      // Scroll choreography for headline & hero stickers
      const scrollT = computeHeroScrollTransform(smoothScrollY, safeVpH);

      // Blend orbit back to straight-on as user scrolls down past the hero into margin stickers
      const heroBlend = Math.max(0, 1 - scrollT.hp * 1.45);
      const idleYaw = isReduced ? 0 : Math.sin(elapsed * 0.45) * 0.06;
      const idlePitch = isReduced ? 0 : Math.cos(elapsed * 0.35) * 0.035;
      const totalYaw = (orbitSpring.x + spring.x * 0.28 + idleYaw) * heroBlend;
      const totalPitch = (orbitSpring.y - spring.y * 0.18 + idlePitch) * heroBlend;

      const camPos = computeOrbitCameraPosition(totalYaw, totalPitch, camZ, baseCamY);
      camera.position.set(camPos.x, camPos.y, camPos.z);
      camera.lookAt(0, baseCamY + 0.35 * heroBlend, 0);

      worldGroup.rotation.y = spring.x * 0.08 * heroBlend;
      worldGroup.rotation.x = spring.y * 0.05 * heroBlend;

      // Signature bold angled tilt like reference image + scroll push away
      headlineGroup.rotation.y = 0.08 * heroBlend + spring.x * 0.14 + scrollT.rotY;
      headlineGroup.rotation.x = -0.04 * heroBlend + spring.y * 0.08 + scrollT.rotX;
      headlineGroup.rotation.z = -0.072 * heroBlend + spring.x * -0.025;
      headlineGroup.position.z = 0.75 + scrollT.zOffset;
      headlineGroup.visible = scrollT.hp < 1.15;

      // Hide hero stickers once scrolled past the hero fold so they never overlap section text
      heroStickersGroup.visible = scrollT.hp < 1.15;
      if (heroStickersGroup.visible) {
        for (let i = 0; i < heroStickers.length; i++) {
          const s = heroStickers[i];
          const bob = isReduced ? 0 : Math.sin(elapsed * s.bobSpeed + s.phase) * s.bobAmp;
          const spread = scrollT.stickerSpread;
          s.group.position.x = s.baseX + s.spreadDirX * spread * 2.2;
          s.group.position.y = s.baseY + bob + s.spreadDirY * spread * 1.1;
          s.group.position.z = s.baseZ + spread * 2.8;
          if (!isReduced) {
            s.group.rotation.x = s.baseRotX + Math.sin(elapsed * s.tumbleSpeed + s.phase) * 0.42;
            s.group.rotation.y = s.baseRotY + Math.cos(elapsed * 0.62 + s.phase) * 0.58;
            s.group.rotation.z = s.baseRotZ + Math.sin(elapsed * s.spinSpeed + s.phase) * 0.24;
          }
        }
      }

      if (marginGroup.visible && !isReduced) {
        for (let i = 0; i < marginStickers.length; i++) {
          const m = marginStickers[i];
          m.group.rotation.y = m.side * -0.22 + Math.sin(elapsed * 0.7 + m.phase) * 0.28;
          m.group.rotation.z = m.baseRotZ + Math.sin(elapsed * m.bobSpeed + m.phase) * 0.08;
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => renderFrame(performance.now()));
      } else {
        frameId = requestAnimationFrame(renderFrame);
      }
    };

    frameId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('resize', onResize);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      resizeObserver.disconnect();
      headlineTextures.front.dispose();
      headlineTextures.sage.dispose();
      headlineTextures.moss.dispose();
      headlineTextures.deep.dispose();
      headlineMats.forEach((m) => m.dispose());
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (domEl.parentNode === mount) {
        mount.removeChild(domEl);
      }
    };
  }, []);

  return (
    <div
      id="scene"
      ref={mountRef}
      data-testid="three-scene"
      aria-hidden="true"
      className="fixed inset-0 z-[1] pointer-events-none transition-opacity duration-500"
      style={{ opacity }}
    />
  );
}
