import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';
import * as THREE from 'three';
import { MOUNTS } from '../data/gameData';
import type { AvatarConfig, EmoteId } from '../types';
import { animateMount, animatePet, createMountMesh, createPetMesh } from '../three/animals';
import {
  animateAvatar,
  applyStudioEnvironment,
  createAvatarMesh,
  disposeObject3D,
  isSoftwareGl,
  scheduleAfterDraw,
} from '../three/helpers';

interface AvatarStudioPreviewProps {
  avatarConfig: AvatarConfig;
  previewEmote?: EmoteId;
  hasRewardAura?: boolean;
}

export const AvatarStudioPreview: React.FC<AvatarStudioPreviewProps> = ({
  avatarConfig,
  previewEmote = 'none',
  hasRewardAura = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const subjectGroupRef = useRef<THREE.Group | null>(null);
  const avatarRef = useRef<THREE.Group | null>(null);
  const mountMeshRef = useRef<THREE.Group | null>(null);
  const petMeshRef = useRef<THREE.Group | null>(null);
  const emoteRef = useRef<EmoteId>(previewEmote);
  const isMountedRef = useRef<boolean>(avatarConfig.mount !== 'none');

  const rotYRef = useRef(0.32);
  const targetRotYRef = useRef(0.32);
  const zoomRef = useRef(3.7);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    emoteRef.current = previewEmote;
  }, [previewEmote]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const w = container.clientWidth || 500;
    const h = container.clientHeight || 500;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 50);
    camera.position.set(0, 1.35, zoomRef.current);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setSize(w, h);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const envTex = applyStudioEnvironment(scene, renderer);

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x164e63, 1.05);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffbeb, 1.25);
    key.position.set(3, 5, 4);
    key.castShadow = !isSoftwareGl;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x22d3ee, 0.55);
    rim.position.set(-3, 3, -3);
    scene.add(rim);

    // Pedestal
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.25, 1.4, 0.18, 36),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.4, roughness: 0.35 })
    );
    ped.position.y = -0.09;
    ped.receiveShadow = true;
    scene.add(ped);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.22, 1.3, 36),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const subjectGroup = new THREE.Group();
    scene.add(subjectGroup);
    subjectGroupRef.current = subjectGroup;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    let disposed = false;
    let frameId = 0;
    let timerId = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      rotYRef.current = THREE.MathUtils.damp(rotYRef.current, targetRotYRef.current, 10, dt);
      const desiredZoom = isMountedRef.current ? Math.max(zoomRef.current, 4.35) : zoomRef.current;
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredZoom, 8, dt);
      const desiredCamY = isMountedRef.current ? 1.65 : 1.15;
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamY, 8, dt);
      camera.lookAt(0, isMountedRef.current ? 1.25 : 0.92, 0);

      if (subjectGroupRef.current) {
        subjectGroupRef.current.rotation.y = rotYRef.current;
      }
      if (avatarRef.current) {
        animateAvatar(
          avatarRef.current,
          {
            emote: emoteRef.current,
            isMoving: false,
            isMounted: isMountedRef.current,
          },
          dt,
          elapsed
        );
      }
      if (mountMeshRef.current) {
        animateMount(mountMeshRef.current, false, false, dt, elapsed);
      }
      if (petMeshRef.current) {
        animatePet(petMeshRef.current, false, dt, elapsed);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 500;
      const nh = container.clientHeight || 500;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (envTex) envTex.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      sceneRef.current = null;
      subjectGroupRef.current = null;
      avatarRef.current = null;
      mountMeshRef.current = null;
      petMeshRef.current = null;
    };
  }, []);

  // Rebuild avatar, mount, and pet whenever avatarConfig changes
  useEffect(() => {
    const group = subjectGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeObject3D(child);
    }
    avatarRef.current = null;
    mountMeshRef.current = null;
    petMeshRef.current = null;

    const mountDef = MOUNTS.find((m) => m.id === avatarConfig.mount);
    const hasMount = avatarConfig.mount !== 'none' && Boolean(mountDef);
    isMountedRef.current = hasMount;

    if (hasMount && avatarConfig.mount !== 'none') {
      const mMesh = createMountMesh(avatarConfig.mount);
      group.add(mMesh);
      mountMeshRef.current = mMesh;
    }

    const av = createAvatarMesh(avatarConfig, hasRewardAura);
    av.position.y = hasMount && mountDef ? mountDef.seatHeight : 0;
    group.add(av);
    avatarRef.current = av;

    if (avatarConfig.pet !== 'none') {
      const petMesh = createPetMesh(avatarConfig.pet);
      petMesh.position.set(0.95, 0, 0.25);
      group.add(petMesh);
      petMeshRef.current = petMesh;
    }
  }, [avatarConfig, hasRewardAura]);

  const onPointerDown = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    const cx = 'touches' in e ? e.touches[0]?.clientX ?? 0 : e.clientX;
    lastXRef.current = cx;
  };

  const onPointerMove = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const cx = 'touches' in e ? e.touches[0]?.clientX ?? 0 : e.clientX;
    targetRotYRef.current += (cx - lastXRef.current) * 0.012;
    lastXRef.current = cx;
  };

  const onPointerUp = () => {
    draggingRef.current = false;
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    zoomRef.current = Math.max(2.6, Math.min(5.6, zoomRef.current + e.deltaY * 0.002));
  };

  return (
    <div
      className="relative w-full h-full cursor-grab active:cursor-grabbing"
      onMouseDown={onPointerDown}
      onMouseMove={onPointerMove}
      onMouseUp={onPointerUp}
      onMouseLeave={onPointerUp}
      onTouchStart={onPointerDown}
      onTouchMove={onPointerMove}
      onTouchEnd={onPointerUp}
      onWheel={onWheel}
    >
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-sm text-slate-300">
          Restaurando visualização 3D...
        </div>
      )}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 glass-panel px-3 py-1.5 rounded-full text-xs text-slate-200 pointer-events-none whitespace-nowrap">
        <RotateCw size={14} className="text-cyan-400 shrink-0" />
        <span>Arraste para girar 360° • Scroll para zoom</span>
      </div>
      <div className="absolute top-4 right-4 flex gap-1.5">
        <button
          type="button"
          onClick={() => {
            targetRotYRef.current -= 0.7;
          }}
          className="glass-panel p-2 rounded-xl text-white hover:bg-white/20 transition cursor-pointer"
          title="Girar Esquerda"
          aria-label="Girar Esquerda"
        >
          <RotateCcw size={16} />
        </button>
        <button
          type="button"
          onClick={() => {
            targetRotYRef.current += 0.7;
          }}
          className="glass-panel p-2 rounded-xl text-white hover:bg-white/20 transition cursor-pointer"
          title="Girar Direita"
          aria-label="Girar Direita"
        >
          <RotateCw size={16} />
        </button>
      </div>
    </div>
  );
};
