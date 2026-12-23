import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { COSTUMES } from '../data/gameData';
import type {
  AvatarAnimState,
  AvatarConfig,
  AvatarFaceRig,
  AvatarPivots,
  EmoteId,
  WeaponId,
} from '../types';

export const isSoftwareGl: boolean = (() => {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export function applyStudioEnvironment(scene: THREE.Scene, renderer: THREE.WebGLRenderer): THREE.Texture | null {
  try {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();
    return envTex;
  } catch {
    return null;
  }
}

export function scheduleAfterDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  setHandle: (id: number) => void
): void {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!gl || typeof gl.fenceSync !== 'function') {
    setHandle(window.setTimeout(cb, 80));
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
    if (state === gl.UNSIGNALED) {
      setHandle(window.setTimeout(poll, 5));
    } else {
      if (sync) gl.deleteSync(sync);
      setHandle(window.setTimeout(cb, 80));
    }
  };
  setHandle(window.setTimeout(poll, 5));
}

export function disposeObject3D(root: THREE.Object3D | null): void {
  if (!root) return;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        if (std.emissiveMap) std.emissiveMap.dispose();
        m.dispose();
      });
    }
  });
}

export function createSignTexture(
  text: string,
  bgColor = '#1e293b',
  textColor = '#ffffff',
  accentColor = '#f97316',
  width = 512,
  height = 128,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, 'rgba(255,255,255,0.08)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, width - 12, height - 12);

    ctx.fillStyle = textColor;
    ctx.font = 'bold 34px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.5)');
    grad.addColorStop(0.65, 'rgba(15, 23, 42, 0.16)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function vinylMat(color: string | number, roughness = 0.32, metalness = 0.03): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0.38,
    clearcoatRoughness: 0.3,
  });
}

function createSparklyEye(x: number, y: number, z: number, darkMat: THREE.Material, whiteMat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.068 * scale, 14, 14), darkMat);
  pupil.scale.set(1, 1.08, 0.5);
  pupil.position.set(x, y, z);
  g.add(pupil);

  const bigSpark = new THREE.Mesh(new THREE.SphereGeometry(0.025 * scale, 8, 8), whiteMat);
  bigSpark.position.set(x + 0.022 * scale, y + 0.024 * scale, z + 0.028 * scale);
  g.add(bigSpark);

  const tinySpark = new THREE.Mesh(new THREE.SphereGeometry(0.013 * scale, 8, 8), whiteMat);
  tinySpark.position.set(x - 0.022 * scale, y - 0.02 * scale, z + 0.028 * scale);
  g.add(tinySpark);
  return g;
}

function createWinkChevron(x: number, y: number, z: number, darkMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const topBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 8), darkMat);
  topBar.position.set(x, y + 0.022, z + 0.015);
  topBar.rotation.z = 1.15;
  const botBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 8), darkMat);
  botBar.position.set(x, y - 0.022, z + 0.015);
  botBar.rotation.z = -1.15;
  g.add(topBar, botBar);
  return g;
}

// =========================================================================
// ADORABLE CHIBI VINYL-TOY AVATAR BUILDER (MATCHING REFERENCE MODEL)
// =========================================================================
export function createAvatarMesh(config: AvatarConfig, hasRewardAura = false): THREE.Group {
  const root = new THREE.Group();
  const costumeDef = COSTUMES.find((c) => c.id === config.costume) || COSTUMES[0];

  const mainColor = config.topColor || costumeDef.defaultColor;
  const accentColor = costumeDef.accentColor;
  const bellyColor = costumeDef.bellyColor;
  const shoeColor = config.shoeColor || costumeDef.shoeColor;

  const skinMat = vinylMat(config.skin || '#d2996c', 0.44, 0.02);
  const suitMat = vinylMat(mainColor, config.outfit === 'balada' ? 0.22 : 0.3, config.outfit === 'balada' ? 0.22 : 0.04);
  const accentMat = vinylMat(accentColor, 0.32, 0.05);
  const bellyMat = vinylMat(bellyColor, 0.38, 0.02);
  const shoeMat = vinylMat(shoeColor, 0.34, 0.06);
  const soleMat = vinylMat(0xf8fafc, 0.4, 0.02);
  const hairMat = vinylMat(config.hairColor || '#8c3b2b', 0.46, 0.02);
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.18 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.6 });

  // Soft contact shadow directly under sneakers
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Body root (so jump & dance squash/stretch can elevate smoothly while shadow stays grounded)
  const bodyRoot = new THREE.Group();
  root.add(bodyRoot);

  // Silhouette scale multipliers
  let sx = 1;
  let sz = 1;
  if (config.body === 'atletico') {
    sx = 1.12;
    sz = 1.08;
  } else if (config.body === 'curvilineo') {
    sx = 1.09;
    sz = 1.14;
  } else if (config.body === 'slim') {
    sx = 0.9;
    sz = 0.92;
  }

  // -------------------------------------------------------------------------
  // 1. PLUMP CHIBI ONESIE TORSO
  // -------------------------------------------------------------------------
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.6;

  const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.3 * sx, 0.24, 10, 18), suitMat);
  torsoMesh.scale.set(1, 1, sz * 0.96);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  // Signature smooth oval belly patch (just like the reference toy!)
  const bellyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.22 * sx, 16, 14), bellyMat);
  bellyPatch.scale.set(0.95, 1.12, 0.35);
  bellyPatch.position.set(0, -0.02, 0.25 * sz);
  torsoGroup.add(bellyPatch);

  // Costume torso accents
  if (config.costume === 'cangaceiro') {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24 * sx, 0.06, 8, 18), vinylMat(0xdc2626, 0.45));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.23;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.06), vinylMat(0x78350f, 0.55));
    strap.rotation.z = 0.55;
    strap.position.set(0, 0.02, 0.28 * sz);
    torsoGroup.add(scarf, strap);
  } else if (config.costume === 'sao_joao') {
    const patch1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.04), vinylMat(0xfacc15, 0.5));
    patch1.position.set(-0.12 * sx, -0.08, 0.29 * sz);
    patch1.rotation.z = 0.15;
    const patch2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.04), vinylMat(0x22c55e, 0.5));
    patch2.position.set(0.12 * sx, 0.05, 0.29 * sz);
    patch2.rotation.z = -0.2;
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.07), vinylMat(0xef4444, 0.35));
    bow.position.set(0, 0.22, 0.27 * sz);
    torsoGroup.add(patch1, patch2, bow);
  } else if (config.costume === 'boi_reis') {
    const ribbonColors = [0xfacc15, 0x22c55e, 0x38bdf8, 0xec4899];
    ribbonColors.forEach((rc, i) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.04), vinylMat(rc, 0.35));
      strip.position.set((-1.5 + i) * 0.11, -0.18, 0.29 * sz);
      torsoGroup.add(strip);
    });
  } else if (config.costume === 'pescador') {
    // Tropical lei necklace
    const leiColors = [0xfacc15, 0xec4899, 0x22c55e, 0xf97316];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), vinylMat(leiColors[i % 4], 0.4));
      flower.position.set(Math.cos(a) * 0.25 * sx, 0.22, Math.sin(a) * 0.24 * sz);
      torsoGroup.add(flower);
    }
  } else if (config.costume === 'cacto') {
    // Little cactus needles/ribs on belly
    [-0.14, 0, 0.14].forEach((rx) => {
      const rib = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.36, 4, 8), vinylMat(0x15803d, 0.5));
      rib.position.set(rx * sx, 0, 0.27 * sz);
      torsoGroup.add(rib);
    });
  }

  // Cute tails for animal costumes!
  if (config.costume === 'gato' || config.costume === 'raposa') {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.34, 6, 10), suitMat);
    tail.position.set(0, -0.05, -0.36 * sz);
    tail.rotation.x = -0.8;
    if (config.costume === 'raposa') {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), bellyMat);
      tip.position.set(0, 0.18, 0);
      tail.add(tip);
    }
    torsoGroup.add(tail);
  } else if (config.costume === 'cachorro' || config.costume === 'jumento') {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 6, 8), accentMat);
    tail.position.set(0, -0.08, -0.34 * sz);
    tail.rotation.x = -0.6;
    torsoGroup.add(tail);
  } else if (config.costume === 'coelho' || config.costume === 'urso') {
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bellyMat);
    pom.position.set(0, -0.1, -0.32 * sz);
    torsoGroup.add(pom);
  }

  // Extra Outfit flair
  if (config.outfit === 'elegante') {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.05), vinylMat(0xeab308, 0.3, 0.4));
    tie.position.set(0, 0.06, 0.31 * sz);
    torsoGroup.add(tie);
  } else if (config.outfit === 'balada') {
    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(0.28 * sx, 0.04, 8, 20),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#ec4899', emissiveIntensity: 0.6 })
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.y = -0.16;
    torsoGroup.add(belt);
  }

  // -------------------------------------------------------------------------
  // 1B. ADORABLE WEARABLE CUTE OUTFITS ("ROUPINHAS FOFAS")
  // -------------------------------------------------------------------------
  const cute = config.cuteOutfit || 'none';
  if (cute !== 'none') {
    const outfitCol = config.bottomColor || '#3b82f6';
    const outfitMat = vinylMat(outfitCol, 0.42, 0.03);
    const goldBtnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 });

    if (cute === 'jardineira') {
      // Cute denim/colored overalls wrapping waist + bib + straps + pocket + buttons
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.305 * sx, 0.32 * sx, 0.26, 18), outfitMat);
      lower.scale.set(1, 1, sz * 0.98);
      lower.position.y = -0.13;
      const bib = new THREE.Mesh(new THREE.BoxGeometry(0.28 * sx, 0.24, 0.14), outfitMat);
      bib.position.set(0, 0.04, 0.23 * sz);
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.16 * sx, 0.11, 0.04), vinylMat('#1d4ed8', 0.45));
      pocket.position.set(0, -0.01, 0.305 * sz);
      [-0.1, 0.1].forEach((bx) => {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.28, 0.22), outfitMat);
        strap.position.set(bx * sx, 0.14, 0.08 * sz);
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), goldBtnMat);
        btn.position.set(bx * sx, 0.12, 0.305 * sz);
        torsoGroup.add(strap, btn);
      });
      torsoGroup.add(lower, bib, pocket);
    } else if (cute === 'vestidinho') {
      // Flared kawaii dress skirt + pastel collar + waist bow
      const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.42 * sx, 0.46, 20), outfitMat);
      skirt.scale.set(1, 1, sz * 0.96);
      skirt.position.y = -0.08;
      skirt.castShadow = true;
      const lace = new THREE.Mesh(new THREE.TorusGeometry(0.39 * sx, 0.032, 8, 22), soleMat);
      lace.rotation.x = Math.PI / 2;
      lace.position.y = -0.28;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24 * sx, 0.045, 8, 18), soleMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.2;
      const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), vinylMat(0xffffff, 0.35));
      bowCenter.position.set(0, 0.04, 0.33 * sz);
      [-0.065, 0.065].forEach((bx) => {
        const loop = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), vinylMat(0xfda4af, 0.35));
        loop.scale.set(1.2, 0.85, 0.5);
        loop.position.set(bx, 0.04, 0.32 * sz);
        torsoGroup.add(loop);
      });
      torsoGroup.add(skirt, lace, collar, bowCenter);
    } else if (cute === 'saia_junina') {
      // Colorful São João flared patchwork skirt + vibrant ribbons
      const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.45 * sx, 0.44, 20), outfitMat);
      skirt.scale.set(1, 1, sz * 0.96);
      skirt.position.y = -0.09;
      skirt.castShadow = true;
      const trimYellow = new THREE.Mesh(new THREE.TorusGeometry(0.41 * sx, 0.032, 8, 22), vinylMat(0xfacc15, 0.35));
      trimYellow.rotation.x = Math.PI / 2;
      trimYellow.position.y = -0.27;
      const ribbonCols = [0xfacc15, 0x22c55e, 0x38bdf8, 0xf97316];
      ribbonCols.forEach((rc, i) => {
        const patch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.035), vinylMat(rc, 0.45));
        const a = -0.65 + i * 0.44;
        patch.position.set(Math.sin(a) * 0.34 * sx, -0.14, Math.cos(a) * 0.34 * sz);
        patch.rotation.y = a;
        torsoGroup.add(patch);
      });
      torsoGroup.add(skirt, trimYellow);
    } else if (cute === 'moletom_bolso') {
      // Cozy kawaii pullover hoodie with kangaroo pocket, drawstrings & heart patch
      const sweater = new THREE.Mesh(new THREE.CylinderGeometry(0.325 * sx, 0.335 * sx, 0.44, 18), outfitMat);
      sweater.scale.set(1, 1, sz * 0.98);
      sweater.position.y = -0.02;
      const ribHem = new THREE.Mesh(new THREE.TorusGeometry(0.31 * sx, 0.04, 8, 18), soleMat);
      ribHem.rotation.x = Math.PI / 2;
      ribHem.position.y = -0.23;
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.28 * sx, 0.14, 0.08), vinylMat(0xf8fafc, 0.45));
      pocket.position.set(0, -0.1, 0.29 * sz);
      const heart = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), vinylMat(0xf43f5e, 0.3));
      heart.scale.set(1.2, 1.0, 0.45);
      heart.position.set(0, 0.08, 0.32 * sz);
      [-0.07, 0.07].forEach((dx) => {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), soleMat);
        cord.position.set(dx, 0.14, 0.31 * sz);
        torsoGroup.add(cord);
      });
      torsoGroup.add(sweater, ribHem, pocket, heart);
    } else if (cute === 'camisa_xadrez') {
      // Cozy Northeastern plaid shirt with collar & bandana
      const shirt = new THREE.Mesh(new THREE.CylinderGeometry(0.315 * sx, 0.325 * sx, 0.42, 18), outfitMat);
      shirt.scale.set(1, 1, sz * 0.98);
      shirt.position.y = -0.02;
      const stripeMat = vinylMat(0xfef08a, 0.45);
      [-0.12, 0, 0.12].forEach((sx2) => {
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.04), stripeMat);
        vBar.position.set(sx2 * sx, -0.02, 0.31 * sz);
        torsoGroup.add(vBar);
      });
      [-0.1, 0.06].forEach((sy2) => {
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.36 * sx, 0.03, 0.04), stripeMat);
        hBar.position.set(0, sy2, 0.31 * sz);
        torsoGroup.add(hBar);
      });
      const bandana = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 4), vinylMat(0xdc2626, 0.4));
      bandana.rotation.x = Math.PI;
      bandana.position.set(0, 0.15, 0.31 * sz);
      torsoGroup.add(shirt, bandana);
    } else if (cute === 'jaqueta_estrela') {
      // Varsity jacket with white zipper trim & big golden star
      const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.325 * sx, 0.33 * sx, 0.44, 18), outfitMat);
      jacket.scale.set(1, 1, sz * 0.98);
      jacket.position.y = -0.02;
      const zip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.04), soleMat);
      zip.position.set(0, -0.02, 0.32 * sz);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24 * sx, 0.045, 8, 18), soleMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.2;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), goldBtnMat);
      star.position.set(0.12 * sx, 0.08, 0.33 * sz);
      torsoGroup.add(jacket, zip, collar, star);
    } else if (cute === 'capa_heroi') {
      // Flowing cute hero/magic cape behind the back + golden star clasp in front
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.56 * sx, 0.56, 0.06), outfitMat);
      cape.position.set(0, -0.08, -0.34 * sz);
      cape.rotation.x = 0.24;
      cape.castShadow = true;
      const claspBand = new THREE.Mesh(new THREE.TorusGeometry(0.25 * sx, 0.036, 8, 18), outfitMat);
      claspBand.rotation.x = Math.PI / 2;
      claspBand.position.y = 0.2;
      const claspStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), goldBtnMat);
      claspStar.position.set(0, 0.18, 0.29 * sz);
      torsoGroup.add(cape, claspBand, claspStar);
    } else if (cute === 'pijama_nuvem') {
      // Soft pastel pajamas with fluffy white 3D cloud patches
      const pj = new THREE.Mesh(new THREE.CylinderGeometry(0.315 * sx, 0.33 * sx, 0.44, 18), outfitMat);
      pj.scale.set(1, 1, sz * 0.98);
      pj.position.y = -0.02;
      const cloudPositions: Array<[number, number, number]> = [
        [-0.12, 0.06, 0.31],
        [0.12, -0.08, 0.31],
        [0, 0.02, -0.31],
      ];
      cloudPositions.forEach(([cx, cy, cz]) => {
        const c1 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), soleMat);
        c1.position.set(cx * sx, cy, cz * sz);
        const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), soleMat);
        c2.position.set((cx + 0.04) * sx, cy - 0.01, cz * sz);
        torsoGroup.add(c1, c2);
      });
      torsoGroup.add(pj);
    } else if (cute === 'praia_boia') {
      // Adorable inflatable duck swim ring around the chibi waist (perfect for Tibau!)
      const floatRing = new THREE.Mesh(new THREE.TorusGeometry(0.36 * sx, 0.11, 12, 24), outfitMat);
      floatRing.rotation.x = Math.PI / 2;
      floatRing.position.y = -0.08;
      floatRing.castShadow = true;
      const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), outfitMat);
      duckHead.position.set(0, 0.05, 0.44 * sz);
      const duckBeak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 8), vinylMat(0xf97316, 0.3));
      duckBeak.rotation.x = Math.PI / 2;
      duckBeak.position.set(0, 0.04, 0.56 * sz);
      [-0.045, 0.045].forEach((ex) => {
        const dEye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), darkMat);
        dEye.position.set(ex, 0.08, 0.53 * sz);
        torsoGroup.add(dEye);
      });
      torsoGroup.add(floatRing, duckHead, duckBeak);
    } else if (cute === 'asa_fada') {
      // Glowing translucent neon fairy wings on the chibi back!
      const wingMat = new THREE.MeshStandardMaterial({
        color: outfitCol,
        emissive: outfitCol,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.82,
        roughness: 0.2,
      });
      [-1, 1].forEach((side) => {
        const upperWing = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), wingMat);
        upperWing.scale.set(1.3, 0.85, 0.14);
        upperWing.position.set(side * 0.34, 0.12, -0.34 * sz);
        upperWing.rotation.z = side * 0.35;
        upperWing.rotation.y = side * -0.45;
        const lowerWing = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), wingMat);
        lowerWing.scale.set(1.15, 0.75, 0.14);
        lowerWing.position.set(side * 0.26, -0.1, -0.34 * sz);
        lowerWing.rotation.z = side * -0.2;
        lowerWing.rotation.y = side * -0.4;
        torsoGroup.add(upperWing, lowerWing);
      });
    } else if (cute === 'smoking_gala') {
      // Classy chibi tuxedo with white shirt front, lapels & crimson bow tie
      const tux = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * sx, 0.33 * sx, 0.44, 18), vinylMat(0x0f172a, 0.32));
      tux.scale.set(1, 1, sz * 0.98);
      tux.position.y = -0.02;
      const shirtV = new THREE.Mesh(new THREE.BoxGeometry(0.16 * sx, 0.34, 0.05), soleMat);
      shirtV.position.set(0, 0.04, 0.31 * sz);
      const bowMat = vinylMat(0xe11d48, 0.3);
      const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 6), bowMat);
      bowL.rotation.z = -Math.PI / 2;
      bowL.position.set(-0.055, 0.19, 0.34 * sz);
      const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 6), bowMat);
      bowR.rotation.z = Math.PI / 2;
      bowR.position.set(0.055, 0.19, 0.34 * sz);
      torsoGroup.add(tux, shirtV, bowL, bowR);
    } else if (cute === 'coroa_junina') {
      // Rainha do Milho festive golden sash + ruffle collar
      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.06), goldBtnMat);
      sash.rotation.z = -0.52;
      sash.position.set(0, 0.0, 0.31 * sz);
      const ruffle = new THREE.Mesh(new THREE.TorusGeometry(0.35 * sx, 0.05, 8, 22), vinylMat(0xf59e0b, 0.35));
      ruffle.rotation.x = Math.PI / 2;
      ruffle.position.y = -0.2;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), vinylMat(0xec4899, 0.2));
      gem.position.set(0, 0.02, 0.35 * sz);
      torsoGroup.add(sash, ruffle, gem);
    }
  }

  // Accessories on Torso
  if (config.accessories?.includes('correntes')) {
    const chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.24 * sx, 0.032, 8, 18),
      new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.88, roughness: 0.18 })
    );
    chain.rotation.x = Math.PI / 2.2;
    chain.position.set(0, 0.21, 0.06);
    torsoGroup.add(chain);
  }
  if (config.accessories?.includes('bolsa')) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.15), vinylMat(0xf43f5e, 0.35));
    bag.position.set(0, 0.02, -0.33 * sz);
    bag.castShadow = true;
    torsoGroup.add(bag);
  }

  bodyRoot.add(torsoGroup);

  // -------------------------------------------------------------------------
  // 2. BIG OVERSIZED CHIBI VINYL HEAD + KIGURUMI HOOD (THE ICONIC SILHOUETTE!)
  // -------------------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.24;

  const isHooded = config.costume !== 'moletom';

  if (isHooded) {
    // Glossy outer kigurumi helmet sphere
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.49, 26, 22), suitMat);
    hood.scale.set(1.06, 0.98, 1.0);
    hood.castShadow = true;
    headGroup.add(hood);

    // Smooth recessed inner chibi face protruding gently at the front
    const faceSphere = new THREE.Mesh(new THREE.SphereGeometry(0.355, 22, 18), skinMat);
    faceSphere.scale.set(1.04, 0.96, 0.65);
    faceSphere.position.set(0, -0.05, 0.27);
    headGroup.add(faceSphere);

    // Sculpted hair styles visible even with kigurumi hoods (bangs + peeking twin-tails/braids/buns!)
    const hs = config.hairStyle || 'curto';
    const tieMat = vinylMat(accentColor, 0.35);
    if (hs !== 'careca') {
      if (hs === 'franja_reta') {
        const straightBang = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.12), hairMat);
        straightBang.position.set(0, 0.18, 0.42);
        headGroup.add(straightBang);
      } else if (hs === 'cacheado' || hs === 'afro') {
        for (let i = -2; i <= 2; i++) {
          const curl = new THREE.Mesh(new THREE.SphereGeometry(hs === 'afro' ? 0.095 : 0.08, 10, 8), hairMat);
          curl.position.set(i * 0.1, 0.17 - Math.abs(i) * 0.02, 0.44 - Math.abs(i) * 0.025);
          headGroup.add(curl);
        }
      } else {
        const bangOffsets: Array<[number, number, number, number, number]> = [
          [0, 0.16, 0.45, 0.11, 0.0],
          [-0.14, 0.14, 0.42, 0.095, 0.35],
          [0.14, 0.14, 0.42, 0.095, -0.35],
          [-0.24, 0.08, 0.37, 0.08, 0.6],
          [0.24, 0.08, 0.37, 0.08, -0.6],
        ];
        bangOffsets.forEach(([bx, by, bz, br, rz]) => {
          const bang = new THREE.Mesh(new THREE.ConeGeometry(br, br * 2.2, 10), hairMat);
          bang.position.set(bx, by, bz);
          bang.rotation.z = Math.PI + rz;
          bang.rotation.x = 0.25;
          headGroup.add(bang);
        });
      }

      // Cute peeking side locks / twin-tails / braids / buns underneath or beside hood!
      if (hs === 'maria_chiquinha') {
        [-1, 1].forEach((side) => {
          const tie = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.032, 8, 14), tieMat);
          tie.position.set(side * 0.48, -0.1, 0.06);
          tie.rotation.y = Math.PI / 2;
          const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.32, 6, 10), hairMat);
          tail.position.set(side * 0.56, -0.26, 0.05);
          tail.rotation.z = side * 0.35;
          headGroup.add(tie, tail);
        });
      } else if (hs === 'coque') {
        [-1, 1].forEach((side) => {
          const bun = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), hairMat);
          bun.position.set(side * 0.46, 0.22, -0.02);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 6, 12), tieMat);
          ring.position.set(side * 0.42, 0.2, -0.01);
          ring.rotation.y = Math.PI / 2;
          headGroup.add(bun, ring);
        });
      } else if (hs === 'rabo_cavalo') {
        const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.38, 6, 10), hairMat);
        pony.position.set(0, -0.14, -0.52);
        pony.rotation.x = 0.45;
        headGroup.add(pony);
      } else if (hs === 'longo' || hs === 'ondulado') {
        [-0.38, 0.38].forEach((lx) => {
          const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.36, 6, 10), hairMat);
          lock.position.set(lx, -0.26, 0.14);
          headGroup.add(lock);
        });
      } else if (hs === 'trancas') {
        [-0.36, 0.36].forEach((lx) => {
          for (let b = 0; b < 3; b++) {
            const bead = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), hairMat);
            bead.position.set(lx, -0.18 - b * 0.12, 0.18);
            headGroup.add(bead);
          }
        });
      } else if (hs === 'topete') {
        const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), hairMat);
        quiff.scale.set(1.3, 0.85, 1.15);
        quiff.position.set(0, 0.23, 0.45);
        headGroup.add(quiff);
      }
    }
  } else {
    // Classic Moscool chibi head without full animal mask (shows full hair styles!)
    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), skinMat);
    headSphere.scale.set(1.04, 0.96, 0.98);
    headSphere.castShadow = true;
    headGroup.add(headSphere);

    [-0.41, 0.41].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), skinMat);
      ear.position.set(ex, -0.03, 0.0);
      headGroup.add(ear);
    });

    // Full sculpted hair styles for unhooded mode
    const hs = config.hairStyle || 'curto';
    const tieMat = vinylMat(accentColor, 0.35);
    const addBaseCap = () => {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      cap.rotation.x = -0.14;
      headGroup.add(cap);
    };

    if (hs === 'curto') {
      addBaseCap();
      [-0.14, 0, 0.14].forEach((bx) => {
        const bang = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 8), hairMat);
        bang.position.set(bx, 0.2, 0.38);
        bang.rotation.z = Math.PI - bx * 2;
        bang.rotation.x = 0.22;
        headGroup.add(bang);
      });
    } else if (hs === 'franja_reta') {
      addBaseCap();
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.14), hairMat);
      fringe.position.set(0, 0.2, 0.38);
      const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.45, 0.42, 16, 1, false, Math.PI * 0.2, Math.PI * 1.6), hairMat);
      bob.position.set(0, -0.08, -0.03);
      headGroup.add(fringe, bob);
    } else if (hs === 'longo') {
      addBaseCap();
      const back = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.45, 0.72, 16), hairMat);
      back.position.set(0, -0.24, -0.1);
      [-0.36, 0.36].forEach((sx2) => {
        const sideLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 6, 10), hairMat);
        sideLock.position.set(sx2, -0.2, 0.12);
        headGroup.add(sideLock);
      });
      headGroup.add(back);
    } else if (hs === 'ondulado') {
      addBaseCap();
      for (let i = 0; i < 6; i++) {
        const ang = Math.PI * 0.65 + (i / 5) * Math.PI * 1.7;
        const wave = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), hairMat);
        wave.position.set(Math.cos(ang) * 0.38, -0.12 - (i % 2) * 0.14, Math.sin(ang) * 0.34 - 0.06);
        headGroup.add(wave);
      }
    } else if (hs === 'maria_chiquinha') {
      addBaseCap();
      [-1, 1].forEach((side) => {
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 8, 14), tieMat);
        tie.position.set(side * 0.44, 0.12, -0.02);
        tie.rotation.y = Math.PI / 2;
        const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.44, 8, 12), hairMat);
        tail.position.set(side * 0.54, -0.08, -0.04);
        tail.rotation.z = side * 0.32;
        headGroup.add(tie, tail);
      });
    } else if (hs === 'coque') {
      addBaseCap();
      [-1, 1].forEach((side) => {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), hairMat);
        bun.position.set(side * 0.36, 0.38, -0.02);
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 6, 14), tieMat);
        band.position.set(side * 0.32, 0.34, -0.02);
        band.rotation.z = side * 0.5;
        headGroup.add(bun, band);
      });
    } else if (hs === 'rabo_cavalo') {
      addBaseCap();
      const scrunchie = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.04, 8, 14), tieMat);
      scrunchie.position.set(0, 0.24, -0.44);
      const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.52, 8, 12), hairMat);
      pony.position.set(0, 0.02, -0.56);
      pony.rotation.x = 0.38;
      headGroup.add(scrunchie, pony);
    } else if (hs === 'cacheado') {
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), hairMat);
        puff.position.set(Math.cos(ang) * 0.35, 0.22 + (i % 2) * 0.08, Math.sin(ang) * 0.32);
        headGroup.add(puff);
      }
      const topPuff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), hairMat);
      topPuff.position.y = 0.32;
      headGroup.add(topPuff);
    } else if (hs === 'afro') {
      const afro = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 16), hairMat);
      afro.position.set(0, 0.16, -0.05);
      headGroup.add(afro);
    } else if (hs === 'topete') {
      addBaseCap();
      const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), hairMat);
      quiff.scale.set(1.25, 0.9, 1.35);
      quiff.position.set(0, 0.38, 0.24);
      quiff.rotation.x = -0.2;
      headGroup.add(quiff);
    } else if (hs === 'moicano') {
      for (let i = 0; i < 5; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 8), hairMat);
        spike.position.set(0, 0.44, 0.18 - i * 0.12);
        spike.rotation.x = -0.22 * (i - 1);
        headGroup.add(spike);
      }
    } else if (hs === 'trancas') {
      addBaseCap();
      for (let i = -2; i <= 2; i++) {
        const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.68, 8), hairMat);
        braid.position.set(i * 0.14, -0.2, -0.32);
        headGroup.add(braid);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2B. COSTUME HOOD FEATURES (ANIMALS + NORDESTINAS)
  // -------------------------------------------------------------------------
  if (config.costume === 'pinguim') {
    // Faithful homage to the attached reference image!
    // White penguin upper hood mask rim
    const whiteMask = new THREE.Mesh(new THREE.SphereGeometry(0.445, 22, 16), bellyMat);
    whiteMask.scale.set(1.02, 0.96, 0.68);
    whiteMask.position.set(0, 0.03, 0.22);
    headGroup.add(whiteMask);

    // Cute glossy black hood eyes on top of mask
    headGroup.add(createSparklyEye(-0.15, 0.3, 0.42, darkMat, whiteMat, 0.72));
    headGroup.add(createSparklyEye(0.15, 0.3, 0.42, darkMat, whiteMat, 0.72));

    // Plump golden yellow beak right between hood eyes
    const beakTop = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 10), vinylMat(0xfacc15, 0.25));
    beakTop.rotation.x = Math.PI / 2 + 0.15;
    beakTop.position.set(0, 0.24, 0.52);
    const beakBot = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.11, 8), vinylMat(0xeab308, 0.3));
    beakBot.rotation.x = Math.PI / 2 + 0.45;
    beakBot.position.set(0, 0.19, 0.49);
    headGroup.add(beakTop, beakBot);

    // Oversized glossy pink cheek circles on the sides of the hood!
    [-0.45, 0.45].forEach((cx) => {
      const sideCheek = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), accentMat);
      sideCheek.scale.set(0.45, 1.15, 1.0);
      sideCheek.position.set(cx, 0.02, 0.22);
      sideCheek.rotation.y = cx < 0 ? -0.35 : 0.35;
      headGroup.add(sideCheek);
    });

    // Little 3-feather crest on top of head
    [-0.06, 0, 0.06].forEach((fx, idx) => {
      const tuft = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, idx === 1 ? 0.09 : 0.055, 4, 8), suitMat);
      tuft.position.set(fx, 0.51, 0.04);
      tuft.rotation.z = -fx * 3.5;
      headGroup.add(tuft);
    });
  } else if (config.costume === 'gato') {
    [-0.28, 0.28].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 10), suitMat);
      ear.position.set(ex, 0.49, 0.04);
      ear.rotation.z = ex < 0 ? 0.32 : -0.32;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 8), accentMat);
      inner.position.set(0, -0.02, 0.05);
      ear.add(inner);
      headGroup.add(ear);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), accentMat);
    nose.position.set(0, 0.25, 0.49);
    headGroup.add(nose);
  } else if (config.costume === 'cachorro') {
    [-0.48, 0.48].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.28, 6, 10), accentMat);
      ear.position.set(ex, 0.12, 0.05);
      ear.rotation.z = ex < 0 ? 0.26 : -0.26;
      headGroup.add(ear);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), darkMat);
    nose.scale.set(1.2, 0.85, 0.8);
    nose.position.set(0, 0.26, 0.49);
    headGroup.add(nose);
  } else if (config.costume === 'jumento') {
    const innerMat = vinylMat(0xfda4af, 0.4);
    [-0.22, 0.22].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.44, 6, 10), suitMat);
      ear.position.set(ex, 0.62, 0.02);
      ear.rotation.z = ex < 0 ? 0.22 : -0.22;
      const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.32, 4, 8), innerMat);
      inner.position.set(0, -0.02, 0.055);
      ear.add(inner);
      headGroup.add(ear);
    });
    for (let i = 0; i < 3; i++) {
      const mane = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), accentMat);
      mane.position.set(0, 0.5 - i * 0.04, 0.1 - i * 0.13);
      headGroup.add(mane);
    }
  } else if (config.costume === 'sapo') {
    [-0.25, 0.25].forEach((ex) => {
      const bump = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), suitMat);
      bump.position.set(ex, 0.46, 0.12);
      const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), whiteMat);
      eyeW.position.set(0, 0.02, 0.09);
      const pup = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), darkMat);
      pup.position.set(0, 0.02, 0.15);
      bump.add(eyeW, pup);
      headGroup.add(bump);
    });
  } else if (config.costume === 'coelho') {
    [-0.2, 0.2].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.48, 6, 10), suitMat);
      ear.position.set(ex, 0.68, 0.02);
      ear.rotation.z = ex < 0 ? 0.16 : -0.16;
      const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.36, 4, 8), accentMat);
      inner.position.set(0, -0.02, 0.058);
      ear.add(inner);
      headGroup.add(ear);
    });
  } else if (config.costume === 'urso') {
    [-0.36, 0.36].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), suitMat);
      ear.position.set(ex, 0.4, 0.02);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), accentMat);
      inner.position.set(0, 0, 0.09);
      ear.add(inner);
      headGroup.add(ear);
    });
  } else if (config.costume === 'raposa') {
    [-0.3, 0.3].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.36, 10), suitMat);
      ear.position.set(ex, 0.5, 0.04);
      ear.rotation.z = ex < 0 ? 0.3 : -0.3;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 8), darkMat);
      tip.position.y = 0.13;
      ear.add(tip);
      headGroup.add(ear);
    });
  } else if (config.costume === 'cangaceiro') {
    // Iconic Lampião leather half-moon hat with golden stars!
    const leatherMat = vinylMat(0x854d0e, 0.52);
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.07, 22), leatherMat);
    brim.position.set(0, 0.34, 0.02);
    brim.rotation.x = -0.1;
    const foldedFront = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.24, 16, 1, false, -0.9, 1.8), leatherMat);
    foldedFront.position.set(0, 0.48, 0.28);
    foldedFront.rotation.x = 0.2;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), leatherMat);
    crown.position.set(0, 0.36, 0);
    [-0.18, 0, 0.18].forEach((sx2) => {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), goldMat);
      star.position.set(sx2, 0.52, 0.56);
      headGroup.add(star);
    });
    headGroup.add(brim, foldedFront, crown);
  } else if (config.costume === 'cacto') {
    // Mandacaru cactus arms on head + blooming pink flower on top!
    [-0.5, 0.5].forEach((cx) => {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 6, 8), suitMat);
      arm.position.set(cx, 0.15, 0);
      arm.rotation.z = cx < 0 ? 0.5 : -0.5;
      headGroup.add(arm);
    });
    const flowerCenter = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), vinylMat(0xfacc15, 0.3));
    flowerCenter.position.set(0, 0.54, 0.06);
    headGroup.add(flowerCenter);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), accentMat);
      petal.scale.set(1.2, 0.6, 1.2);
      petal.position.set(Math.cos(a) * 0.11, 0.53, 0.06 + Math.sin(a) * 0.11);
      headGroup.add(petal);
    }
  } else if (config.costume === 'sao_joao' || config.costume === 'pescador') {
    // Festive woven straw hat
    const strawMat = vinylMat(0xfde047, 0.65);
    const bandMat = vinylMat(config.costume === 'sao_joao' ? 0xef4444 : 0x0284c7, 0.4);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.06, 22), strawMat);
    brim.position.set(0, 0.36, 0);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.28, 18), strawMat);
    crown.position.set(0, 0.5, 0);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.385, 0.08, 18), bandMat);
    band.position.set(0, 0.41, 0);
    headGroup.add(brim, crown, band);
  } else if (config.costume === 'boi_reis') {
    // Bull horns + golden forehead star
    const hornMat = vinylMat(0xf8fafc, 0.3);
    [-0.36, 0.36].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.38, 10), hornMat);
      horn.position.set(hx, 0.44, 0.05);
      horn.rotation.z = hx < 0 ? 0.55 : -0.55;
      headGroup.add(horn);
    });
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.09, 0),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 })
    );
    star.position.set(0, 0.32, 0.48);
    headGroup.add(star);
  } else if (config.costume === 'dragao_sertao') {
    // Rare Emerald Dragon hood with golden horns, dorsal crest & tiny wings!
    const goldHornMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 });
    [-0.24, 0.24].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 8), goldHornMat);
      horn.position.set(hx, 0.52, -0.02);
      horn.rotation.z = hx < 0 ? 0.35 : -0.35;
      horn.rotation.x = -0.25;
      headGroup.add(horn);
    });
    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), goldHornMat);
      spike.position.set(0, 0.48 - i * 0.08, 0.08 - i * 0.18);
      spike.rotation.x = -0.45 * i;
      headGroup.add(spike);
    }
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.05), accentMat);
      wing.position.set(side * 0.36, 0.08, -0.34 * sz);
      wing.rotation.y = side * -0.4;
      wing.rotation.z = side * 0.25;
      torsoGroup.add(wing);
    });
  } else if (config.costume === 'unicornio') {
    // Rare Magic Unicorn hood with glowing spiral horn & pastel rainbow mane!
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.2,
    });
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 10), hornMat);
    horn.position.set(0, 0.54, 0.3);
    horn.rotation.x = 0.42;
    headGroup.add(horn);
    [-0.26, 0.26].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 8), suitMat);
      ear.position.set(ex, 0.48, 0.06);
      ear.rotation.z = ex < 0 ? 0.3 : -0.3;
      headGroup.add(ear);
    });
    const rainbow = [0xec4899, 0x38bdf8, 0xfacc15, 0xa855f7];
    rainbow.forEach((col, i) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), vinylMat(col, 0.3));
      puff.position.set(0, 0.5 - i * 0.1, 0.04 - i * 0.15);
      headGroup.add(puff);
    });
  } else if (config.costume === 'tatu_bola') {
    // Rare Potiguar Armadillo with segmented armored bands & cute ears!
    const armorMat = vinylMat(0x92400e, 0.42, 0.15);
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.495, 0.045, 8, 22), armorMat);
      band.position.set(0, 0.16 - i * 0.12, -0.05);
      band.rotation.x = Math.PI / 2 - 0.35;
      headGroup.add(band);
    }
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), armorMat);
    shell.scale.set(1.05, 1.15, 0.65);
    shell.position.set(0, 0.02, -0.28 * sz);
    torsoGroup.add(shell);
    [-0.28, 0.28].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.18, 6, 8), accentMat);
      ear.position.set(ex, 0.46, 0.06);
      ear.rotation.z = ex < 0 ? 0.3 : -0.3;
      headGroup.add(ear);
    });
  }

  // -------------------------------------------------------------------------
  // 2C. EXPRESSIVE KAWAII FACE RIG (DYNAMICALLY REACTS TO EMOTIONS!)
  // -------------------------------------------------------------------------
  const faceZ = isHooded ? 0.485 : 0.4;
  const eyeY = -0.05;
  const eyeX = 0.14;

  // Blush cheeks (always cute!)
  [-0.21, 0.21].forEach((bx) => {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), blushMat);
    blush.scale.set(1.25, 0.65, 0.3);
    blush.position.set(bx, eyeY - 0.075, faceZ - 0.015);
    headGroup.add(blush);
  });

  // 1) Normal cute eyes
  const normalEyes = new THREE.Group();
  normalEyes.add(createSparklyEye(-eyeX, eyeY, faceZ, darkMat, whiteMat));
  normalEyes.add(createSparklyEye(eyeX, eyeY, faceZ, darkMat, whiteMat));
  headGroup.add(normalEyes);

  // 2) Wink eyes (default for reference-image look!)
  const winkEyes = new THREE.Group();
  winkEyes.add(createWinkChevron(-eyeX, eyeY, faceZ, darkMat));
  winkEyes.add(createSparklyEye(eyeX, eyeY, faceZ, darkMat, whiteMat));
  headGroup.add(winkEyes);

  // 3) Happy ^ ^ eyes
  const happyEyes = new THREE.Group();
  [-eyeX, eyeX].forEach((ex) => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.017, 6, 12, Math.PI), darkMat);
    arc.position.set(ex, eyeY - 0.01, faceZ + 0.01);
    happyEyes.add(arc);
  });
  headGroup.add(happyEyes);

  // 4) Sad watery eyes + worried brows
  const sadEyes = new THREE.Group();
  sadEyes.add(createSparklyEye(-eyeX, eyeY, faceZ, darkMat, whiteMat, 0.92));
  sadEyes.add(createSparklyEye(eyeX, eyeY, faceZ, darkMat, whiteMat, 0.92));
  [-eyeX, eyeX].forEach((ex) => {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.08, 4, 6), darkMat);
    brow.position.set(ex, eyeY + 0.095, faceZ + 0.01);
    brow.rotation.z = ex < 0 ? 1.25 : -1.25;
    sadEyes.add(brow);
  });
  headGroup.add(sadEyes);

  // 5) Angry eyes + sharp V brows
  const angryEyes = new THREE.Group();
  angryEyes.add(createSparklyEye(-eyeX, eyeY, faceZ, darkMat, whiteMat, 0.85));
  angryEyes.add(createSparklyEye(eyeX, eyeY, faceZ, darkMat, whiteMat, 0.85));
  [-eyeX, eyeX].forEach((ex) => {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.095, 4, 6), darkMat);
    brow.position.set(ex, eyeY + 0.09, faceZ + 0.015);
    brow.rotation.z = ex < 0 ? -1.15 : 1.15;
    angryEyes.add(brow);
  });
  headGroup.add(angryEyes);

  // 6) Surprised wide eyes
  const surprisedEyes = new THREE.Group();
  surprisedEyes.add(createSparklyEye(-eyeX, eyeY, faceZ, darkMat, whiteMat, 1.2));
  surprisedEyes.add(createSparklyEye(eyeX, eyeY, faceZ, darkMat, whiteMat, 1.2));
  headGroup.add(surprisedEyes);

  // 7) Sleepy closed eyes
  const sleepEyes = new THREE.Group();
  [-eyeX, eyeX].forEach((ex) => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 12, Math.PI), darkMat);
    arc.rotation.z = Math.PI;
    arc.position.set(ex, eyeY + 0.02, faceZ + 0.01);
    sleepEyes.add(arc);
  });
  headGroup.add(sleepEyes);

  // 8) Love pink heart eyes
  const loveEyes = new THREE.Group();
  const heartMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  [-eyeX, eyeX].forEach((ex) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), heartMat);
    h.scale.set(1.15, 0.95, 0.45);
    h.position.set(ex, eyeY, faceZ + 0.01);
    loveEyes.add(h);
  });
  headGroup.add(loveEyes);

  // Mouths
  const smileMouth = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.016, 6, 12, Math.PI), darkMat);
  smileMouth.rotation.z = Math.PI;
  smileMouth.position.set(0, eyeY - 0.055, faceZ + 0.008);
  headGroup.add(smileMouth);

  const sadMouth = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.016, 6, 12, Math.PI), darkMat);
  sadMouth.position.set(0, eyeY - 0.11, faceZ + 0.008);
  headGroup.add(sadMouth);

  const openMouth = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), new THREE.MeshBasicMaterial({ color: 0x9f1239 }));
  openMouth.scale.set(1, 1.2, 0.4);
  openMouth.position.set(0, eyeY - 0.08, faceZ + 0.01);
  headGroup.add(openMouth);

  const faceRig: AvatarFaceRig = {
    normalEyes,
    winkEyes,
    happyEyes,
    sadEyes,
    angryEyes,
    surprisedEyes,
    sleepEyes,
    loveEyes,
    smileMouth,
    sadMouth,
    openMouth,
  };
  applyFaceExpression(faceRig, 'none', Boolean(config.wink));

  // Optional Head Accessories
  if (config.accessories?.includes('oculos')) {
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.88 });
    [-0.14, 0.14].forEach((gx) => {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.04), glassMat);
      lens.position.set(gx, eyeY + 0.01, faceZ + 0.045);
      headGroup.add(lens);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.03), glassMat);
    bridge.position.set(0, eyeY + 0.02, faceZ + 0.045);
    headGroup.add(bridge);
  }
  if (config.accessories?.includes('chapeu_nordestino') && config.costume !== 'cangaceiro') {
    const hatMat = vinylMat(0xa16207, 0.65);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.65, 0.05, 18), hatMat);
    brim.position.y = 0.42;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 16), hatMat);
    crown.position.y = 0.54;
    headGroup.add(brim, crown);
  }
  if (config.accessories?.includes('bone')) {
    const capMat = vinylMat(0xef4444, 0.45);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
      capMat
    );
    dome.position.y = 0.12;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.3), capMat);
    visor.position.set(0, 0.22, 0.42);
    headGroup.add(dome, visor);
  }
  if (config.accessories?.includes('fone')) {
    const hpMat = vinylMat(0x38bdf8, 0.25, 0.45);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.04, 8, 20, Math.PI), hpMat);
    band.position.y = 0.06;
    headGroup.add(band);
    [-0.51, 0.51].forEach((hx) => {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 14), hpMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(hx, 0.02, 0);
      headGroup.add(ear);
    });
  }
  if (config.accessories?.includes('coroa') || hasRewardAura) {
    const crownMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: hasRewardAura ? '#f59e0b' : '#000000',
      emissiveIntensity: hasRewardAura ? 0.6 : 0,
      metalness: 0.85,
      roughness: 0.18,
    });
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.16, 8), crownMat);
    crownBase.position.y = 0.56;
    headGroup.add(crownBase);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 6), crownMat);
      tip.position.set(Math.cos(ang) * 0.19, 0.66, Math.sin(ang) * 0.19);
      headGroup.add(tip);
    }
  }

  bodyRoot.add(headGroup);

  // -------------------------------------------------------------------------
  // 3. CHUNKY ROUNDED CHIBI ARMS & CUTE MITTEN HANDS
  // -------------------------------------------------------------------------
  const armGeo = new THREE.CapsuleGeometry(0.095 * sx, 0.24, 6, 12);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.34 * sx, 0.78, 0);
  const leftArm = new THREE.Mesh(armGeo, suitMat);
  leftArm.position.y = -0.18;
  leftArm.castShadow = true;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), suitMat);
  leftHand.position.y = -0.35;
  const leftThumb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), suitMat);
  leftThumb.position.set(0.07, -0.33, 0.05);
  leftArmPivot.add(leftArm, leftHand, leftThumb);
  bodyRoot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.34 * sx, 0.78, 0);
  const rightArm = new THREE.Mesh(armGeo, suitMat);
  rightArm.position.y = -0.18;
  rightArm.castShadow = true;
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), suitMat);
  rightHand.position.y = -0.35;
  const rightThumb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), suitMat);
  rightThumb.position.set(-0.07, -0.33, 0.05);
  rightArmPivot.add(rightArm, rightHand, rightThumb);

  // Drink prop in right hand (hidden by default)
  const drinkGroup = new THREE.Group();
  drinkGroup.position.set(0, -0.36, 0.15);
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.048, 0.17, 10),
    new THREE.MeshStandardMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85, roughness: 0.1 })
  );
  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.042, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#f97316', emissiveIntensity: 0.25 })
  );
  liquid.position.y = -0.01;
  const straw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.15, 6),
    new THREE.MeshStandardMaterial({ color: '#ec4899' })
  );
  straw.position.set(0.02, 0.09, 0);
  straw.rotation.z = -0.25;
  drinkGroup.add(cup, liquid, straw);
  drinkGroup.visible = false;
  rightArmPivot.add(drinkGroup);

  // Custom 3D Boteco Cachaça Bottles & Northeastern Food Props in Right Hand!
  const consumableProps: Record<string, THREE.Group> = {};
  const addHandProp = (key: string, builder: (g: THREE.Group) => void) => {
    const g = new THREE.Group();
    g.position.set(0, -0.34, 0.16);
    builder(g);
    g.visible = false;
    rightArmPivot.add(g);
    consumableProps[key] = g;
  };

  // 1. Ypióca (Garrafa Empalhada clássica + rótulo dourado)
  addHandProp('ypioca', (g) => {
    const strawBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.06, 0.22, 12),
      new THREE.MeshStandardMaterial({ color: '#d4a359', roughness: 0.85 })
    );
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.044, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.25 })
    );
    neck.position.y = 0.15;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.6, roughness: 0.25 })
    );
    cap.position.y = 0.21;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.061, 0.061, 0.055, 12),
      new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.4 })
    );
    band.position.y = 0.02;
    g.add(strawBody, neck, cap, band);
  });

  // 2. Pitú (Latinha/Garrafa branca e vermelha clássica)
  addHandProp('pitu', (g) => {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.28, metalness: 0.25 })
    );
    const redStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.054, 0.065, 12),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 })
    );
    redStripe.position.y = 0.01;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.052, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.2 })
    );
    rim.position.y = 0.095;
    g.add(can, redStripe, rim);
  });

  // 3. 51 (Garrafa verde clássica com faixa vermelha e dourada)
  addHandProp('c51', (g) => {
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.21, 12),
      new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.22, metalness: 0.1 })
    );
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.042, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.22 })
    );
    neck.position.y = 0.15;
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.057, 0.057, 0.075, 12),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 })
    );
    const goldRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.7, roughness: 0.25 })
    );
    goldRing.position.y = 0.038;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.03, 10),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3 })
    );
    cap.position.y = 0.21;
    g.add(bottle, neck, label, goldRing, cap);
  });

  // 4. Água de Coco (Coco verde com canudo)
  addHandProp('agua_coco', (g) => {
    const coco = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.65 })
    );
    const st = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: '#facc15' })
    );
    st.position.set(0.02, 0.1, 0);
    st.rotation.z = -0.25;
    g.add(coco, st);
  });

  // 5. Café Forte
  addHandProp('cafe', (g) => {
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.05, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3 })
    );
    const coffee = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12),
      new THREE.MeshStandardMaterial({ color: '#3b1d0a', roughness: 0.2 })
    );
    coffee.position.y = 0.052;
    g.add(mug, coffee);
  });

  // 6. Comidas Nordestinas (Pratinho de Carne de Sol / Cuscuz / Pastel / Espetinho / Bolo)
  const makePlateProp = (key: string, topColor: string, accentColor: string) => {
    addHandProp(key, (g) => {
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.085, 0.022, 14),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 })
      );
      const food = new THREE.Mesh(
        new THREE.SphereGeometry(0.072, 10, 8),
        new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.72 })
      );
      food.scale.set(1.1, 0.65, 1.0);
      food.position.y = 0.045;
      const garnish = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.032, 0.06),
        new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.6 })
      );
      garnish.position.set(0.03, 0.065, 0.01);
      g.add(plate, food, garnish);
    });
  };
  makePlateProp('carne_sol', '#7c2d12', '#fef08a');
  makePlateProp('cuscuz', '#facc15', '#ffffff');
  makePlateProp('pastel', '#f59e0b', '#fde047');
  makePlateProp('bolo', '#eab308', '#fef3c7');

  addHandProp('espetinho', (g) => {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: '#d6a36b', roughness: 0.85 })
    );
    g.add(stick);
    for (let i = 0; i < 3; i++) {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.046, 0.055),
        new THREE.MeshStandardMaterial({ color: i === 1 ? '#b45309' : '#7c2d12', roughness: 0.65 })
      );
      cube.position.y = 0.02 + i * 0.055;
      cube.rotation.y = i * 0.4;
      g.add(cube);
    }
  });

  // Composite 3D Cartoon Brawl Weapons mounted in Right Hand!
  const weaponProps: Record<string, THREE.Group> = {};
  const addWeaponProp = (key: string, builder: (g: THREE.Group) => void) => {
    const g = new THREE.Group();
    g.position.set(0, -0.35, 0.14);
    builder(g);
    g.visible = false;
    rightArmPivot.add(g);
    weaponProps[key] = g;
  };

  // 1. Porrete de Madeira (Tacape cônico com anéis de ferro e pregos cartoon)
  addWeaponProp('porrete', (g) => {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#854d0e', roughness: 0.82 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.9 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.35 });
    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.042, 0.92, 10), woodMat);
    club.position.set(0, 0.34, 0.08);
    club.rotation.x = 0.25;
    club.castShadow = true;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.24, 10), darkWoodMat);
    grip.position.set(0, -0.02, 0.0);
    grip.rotation.x = 0.25;
    const ring1 = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.06, 10), ironMat);
    ring1.position.set(0, 0.56, 0.14);
    ring1.rotation.x = 0.25;
    g.add(club, grip, ring1);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const stud = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.07, 6), ironMat);
      stud.position.set(Math.cos(a) * 0.115, 0.65, 0.16 + Math.sin(a) * 0.115);
      stud.rotation.z = -Math.cos(a) * (Math.PI / 2);
      stud.rotation.x = Math.sin(a) * (Math.PI / 2);
      g.add(stud);
    }
  });

  // 2. Martelão Gigante Cartoon (Marretão vermelho/amarelo com cabo de madeira)
  addWeaponProp('martelo', (g) => {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.042, 0.95, 10),
      new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.78 })
    );
    handle.position.set(0, 0.36, 0.06);
    handle.rotation.x = 0.2;
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.56, 14),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.18 })
    );
    head.rotation.z = Math.PI / 2;
    head.position.set(0, 0.78, 0.15);
    head.castShadow = true;
    const capMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.28, metalness: 0.45 });
    const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.07, 14), capMat);
    capL.rotation.z = Math.PI / 2;
    capL.position.set(-0.26, 0.78, 0.15);
    const capR = capL.clone();
    capR.position.x = 0.26;
    g.add(handle, head, capL, capR);
  });

  // 3. Taco de Beisebol (Alumínio / Madeira com fita preta no cabo)
  addWeaponProp('taco', (g) => {
    const bat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.028, 1.02, 12),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.68, roughness: 0.26 })
    );
    bat.position.set(0, 0.4, 0.08);
    bat.rotation.x = 0.25;
    bat.castShadow = true;
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.032, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 })
    );
    grip.position.set(0, 0.02, -0.02);
    grip.rotation.x = 0.25;
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.074, 0.068, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 })
    );
    stripe.position.set(0, 0.66, 0.15);
    stripe.rotation.x = 0.25;
    g.add(bat, grip, stripe);
  });

  // 4. Peixeira Sertaneja (Cabo madeira, guarda latão, lâmina metálica)
  addWeaponProp('peixeira', (g) => {
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.04, 0.24, 10),
      new THREE.MeshStandardMaterial({ color: '#5c2d0e', roughness: 0.8 })
    );
    handle.rotation.x = 0.35;
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.035, 0.07),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.78, roughness: 0.25 })
    );
    guard.position.set(0, 0.12, 0.04);
    guard.rotation.x = 0.35;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.66, 0.11),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.88, roughness: 0.18 })
    );
    blade.position.set(0, 0.44, 0.16);
    blade.rotation.x = 0.35;
    blade.castShadow = true;
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.056, 0.14, 4),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.9, roughness: 0.15 })
    );
    tip.position.set(0, 0.81, 0.29);
    tip.rotation.x = 0.35;
    tip.scale.set(0.35, 1, 1);
    g.add(handle, guard, blade, tip);
  });

  // 5. Garrafada de Boteco (Garrafa verde alta estilizada)
  addWeaponProp('garrafada', (g) => {
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#15803d',
      roughness: 0.18,
      metalness: 0.1,
      transparent: true,
      opacity: 0.92,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.32, 12), glassMat);
    body.position.set(0, 0.24, 0.06);
    body.rotation.x = 0.2;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.068, 0.22, 10), glassMat);
    neck.position.set(0, 0.02, 0.01);
    neck.rotation.x = 0.2;
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.12, 12),
      new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.6 })
    );
    label.position.set(0, 0.24, 0.06);
    label.rotation.x = 0.2;
    g.add(body, neck, label);
  });

  // 6. Chinelada Havaiana (Sola azul/branca + tira V clássica)
  addWeaponProp('chinelo', (g) => {
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.04, 0.34),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.55 })
    );
    sole.position.set(0, 0.14, 0.1);
    sole.rotation.x = 0.7;
    const topSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.015, 0.32),
      new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 })
    );
    topSole.position.set(0, 0.16, 0.12);
    topSole.rotation.x = 0.7;
    const strapMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 });
    const strapL = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.18, 6), strapMat);
    strapL.position.set(-0.04, 0.19, 0.15);
    strapL.rotation.set(0.7, 0, -0.45);
    const strapR = strapL.clone();
    strapR.position.x = 0.04;
    strapR.rotation.z = 0.45;
    g.add(sole, topSole, strapL, strapR);
  });

  // 7. Baladeira / Estilingue (Forquilha Y de madeira + elástico vermelho)
  addWeaponProp('estilingue', (g) => {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.85 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.24, 8), woodMat);
    stem.position.set(0, 0.06, 0.05);
    const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.22, 8), woodMat);
    forkL.position.set(-0.075, 0.23, 0.05);
    forkL.rotation.z = 0.48;
    const forkR = forkL.clone();
    forkR.position.x = 0.075;
    forkR.rotation.z = -0.48;
    const bandMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 });
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.022), bandMat);
    band.position.set(0, 0.31, 0.03);
    g.add(stem, forkL, forkR, band);
  });

  // 8. Pistola de Choque Cartoon (Cano estilizado com ponta neon)
  addWeaponProp('pistola', (g) => {
    const metalMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.72, roughness: 0.3 });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.1), metalMat);
    grip.position.set(0, 0.02, 0.03);
    grip.rotation.x = 0.22;
    const slide = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.11, 0.38),
      new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.8, roughness: 0.25 })
    );
    slide.position.set(0, 0.13, 0.16);
    slide.castShadow = true;
    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10),
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.7,
        roughness: 0.2,
      })
    );
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.13, 0.37);
    g.add(grip, slide, muzzle);
  });

  // 9. Bomba de São João (Esfera preta + colar dourado + pavio aceso!)
  addWeaponProp('bomba', (g) => {
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.55, roughness: 0.32 })
    );
    sphere.position.set(0, 0.14, 0.1);
    sphere.castShadow = true;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.06, 10),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.75, roughness: 0.28 })
    );
    collar.position.set(0, 0.28, 0.1);
    const fuse = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.12, 6),
      new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.9 })
    );
    fuse.position.set(0.03, 0.35, 0.1);
    fuse.rotation.z = -0.35;
    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.045, 0),
      new THREE.MeshBasicMaterial({ color: '#fb923c' })
    );
    spark.position.set(0.06, 0.41, 0.1);
    g.add(sphere, collar, fuse, spark);
  });

  // Orbiting Golden Dizzy Stars above Head (shown when drunk OR knocked out!)
  const dizzyStars = new THREE.Group();
  dizzyStars.position.set(0, 0.64, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
  const starPinkMat = new THREE.MeshBasicMaterial({ color: '#f472b6' });
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.068, 0),
      i % 2 === 0 ? starMat : starPinkMat
    );
    star.position.set(Math.cos(ang) * 0.42, Math.sin(ang * 2) * 0.05, Math.sin(ang) * 0.42);
    dizzyStars.add(star);
  }
  dizzyStars.visible = false;
  headGroup.add(dizzyStars);

  // Cute Floating Golden KO Halo (visible when avatar dies / waiting 10s respawn!)
  const koHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.045, 10, 24),
    new THREE.MeshBasicMaterial({ color: '#fde047' })
  );
  koHalo.rotation.x = Math.PI / 2;
  koHalo.position.set(0, 1.35, 0);
  koHalo.visible = false;
  root.add(koHalo);

  bodyRoot.add(rightArmPivot);

  // -------------------------------------------------------------------------
  // 4. STUBBY LEGS + BIG CHUNKY SNEAKERS WITH WHITE SOLES & STRAPS
  // -------------------------------------------------------------------------
  const buildChunkyLeg = (x: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(x, 0.36, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115 * sx, 0.105 * sx, 0.18, 12), suitMat);
    thigh.position.y = -0.09;
    thigh.castShadow = true;

    // Chunky yellow/colored sneaker upper
    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.32), shoeMat);
    shoeUpper.position.set(0, -0.24, 0.04);
    shoeUpper.castShadow = true;

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), shoeMat);
    toeCap.scale.set(1.04, 0.78, 0.9);
    toeCap.position.set(0, -0.25, 0.16);

    // Thick white sneaker sole
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.36), soleMat);
    sole.position.set(0, -0.33, 0.05);

    // Cute velcro/lace strap on sneaker front
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.05), soleMat);
    strap.position.set(0, -0.19, 0.2);

    legPivot.add(thigh, shoeUpper, toeCap, sole, strap);
    return legPivot;
  };

  const leftLegPivot = buildChunkyLeg(-0.155 * sx);
  const rightLegPivot = buildChunkyLeg(0.155 * sx);
  bodyRoot.add(leftLegPivot, rightLegPivot);

  // Reward Golden Aura Ring on ground
  let auraMesh: THREE.Mesh | null = null;
  if (hasRewardAura) {
    auraMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 28),
      new THREE.MeshBasicMaterial({ color: '#fbbf24', side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    auraMesh.rotation.x = -Math.PI / 2;
    auraMesh.position.y = 0.04;
    root.add(auraMesh);
  }

  const pivots: AvatarPivots = {
    bodyRoot,
    torso: torsoGroup,
    head: headGroup,
    leftArm: leftArmPivot,
    rightArm: rightArmPivot,
    leftLeg: leftLegPivot,
    rightLeg: rightLegPivot,
    drink: drinkGroup,
    consumableProps,
    weaponProps,
    dizzyStars,
    koHalo,
    aura: auraMesh,
    contactShadow,
    faceRig,
    defaultWink: Boolean(config.wink),
  };
  root.userData.pivots = pivots;
  return root;
}

function applyFaceExpression(rig: AvatarFaceRig, emote: EmoteId, defaultWink: boolean): void {
  rig.normalEyes.visible = false;
  rig.winkEyes.visible = false;
  rig.happyEyes.visible = false;
  rig.sadEyes.visible = false;
  rig.angryEyes.visible = false;
  rig.surprisedEyes.visible = false;
  rig.sleepEyes.visible = false;
  rig.loveEyes.visible = false;

  rig.smileMouth.visible = false;
  rig.sadMouth.visible = false;
  rig.openMouth.visible = false;

  if (emote === 'happy' || emote === 'laugh' || emote === 'party' || emote === 'forro' || emote === 'quadrilha') {
    rig.happyEyes.visible = true;
    rig.openMouth.visible = emote === 'laugh' || emote === 'party';
    rig.smileMouth.visible = !rig.openMouth.visible;
  } else if (emote === 'love' || emote === 'kiss') {
    rig.loveEyes.visible = true;
    rig.smileMouth.visible = true;
  } else if (emote === 'sad' || emote === 'cry') {
    rig.sadEyes.visible = true;
    rig.sadMouth.visible = true;
  } else if (emote === 'angry' || emote === 'attack_swing' || emote === 'attack_punch' || emote === 'attack_kick' || emote === 'attack_shoot') {
    rig.angryEyes.visible = true;
    rig.openMouth.visible = emote !== 'angry';
    rig.sadMouth.visible = emote === 'angry';
  } else if (emote === 'surprised' || emote === 'scared' || emote === 'hit_stun') {
    rig.surprisedEyes.visible = true;
    rig.openMouth.visible = true;
  } else if (emote === 'sleepy' || emote === 'dead') {
    rig.sleepEyes.visible = true;
    rig.sadMouth.visible = emote === 'dead';
    rig.openMouth.visible = emote !== 'dead';
  } else if (emote === 'cool' || emote === 'piseiro' || emote === 'brega_funk') {
    rig.winkEyes.visible = true;
    rig.smileMouth.visible = true;
  } else {
    if (defaultWink) rig.winkEyes.visible = true;
    else rig.normalEyes.visible = true;
    rig.smileMouth.visible = true;
  }
}

export function animateAvatar(mesh: THREE.Group, state: AvatarAnimState, dt: number, time: number): void {
  const p = mesh.userData.pivots as AvatarPivots | undefined;
  if (!p) return;

  const held = state.heldItem && state.heldItem !== 'none' ? state.heldItem : null;
  const equippedWeapon =
    !held && state.weapon && state.weapon !== 'none' ? state.weapon : null;

  if (p.consumableProps) {
    for (const [key, group] of Object.entries(p.consumableProps)) {
      group.visible = key === held;
    }
  }
  if (p.weaponProps) {
    for (const [key, group] of Object.entries(p.weaponProps)) {
      group.visible = key === equippedWeapon;
    }
  }
  p.drink.visible =
    !held &&
    !equippedWeapon &&
    (Boolean(state.hasDrink) || state.emote === 'toast' || state.emote === 'party');
  p.contactShadow.visible = !state.isMounted;

  const isDead = Boolean(state.isDead) || state.emote === 'dead';
  const drunkLevel = state.drunkLevel || 0;
  const drunkRatio = Math.max(0, Math.min(1, (drunkLevel - 28) / 72));
  if (p.dizzyStars) {
    p.dizzyStars.visible = isDead || drunkLevel >= 65 || state.emote === 'hit_stun';
    if (p.dizzyStars.visible) {
      p.dizzyStars.rotation.y = time * 4.4;
      p.dizzyStars.position.y = 0.64 + Math.sin(time * 4.5) * 0.04;
    }
  }
  if (p.koHalo) {
    p.koHalo.visible = isDead;
    if (isDead) {
      p.koHalo.position.set(0, 1.05 + Math.sin(time * 3.8) * 0.12, -0.35);
      p.koHalo.rotation.z = time * 2.2;
    }
  }

  if (p.aura) {
    p.aura.rotation.z += dt * 1.5;
    p.aura.scale.setScalar(1 + Math.sin(time * 4) * 0.08);
  }

  // Facial expression override when KO / hit / drunk
  const faceEmote: EmoteId = isDead
    ? 'dead'
    : state.emote !== 'none'
    ? state.emote
    : drunkLevel >= 80
    ? 'sleepy'
    : drunkLevel >= 45
    ? 'happy'
    : 'none';
  applyFaceExpression(p.faceRig, faceEmote, p.defaultWink);

  let targetRootY = state.jumpOffset || 0;
  let targetRootRotX = 0;
  let targetRootRotY = 0;
  let targetRootRotZ = 0;
  let targetHeadY = 1.24;
  let targetHeadRotY = 0;
  let targetHeadRotX = 0;
  let targetHeadRotZ = 0;
  let targetLA = 0;
  let targetRA = 0;
  let targetLAZ = 0.16;
  let targetRAZ = -0.16;
  let targetLL = 0;
  let targetRL = 0;
  let targetLLZ = 0;
  let targetRLZ = 0;

  if (isDead) {
    // Dramatic cartoon KO collapse flat on the ground!
    targetRootY = 0.24;
    targetRootRotX = -Math.PI / 2;
    targetRootRotZ = 0.12;
    targetLA = -0.4;
    targetRA = -0.3;
    targetLAZ = 1.05;
    targetRAZ = -1.05;
    targetLLZ = -0.35;
    targetRLZ = 0.35;
    targetHeadRotZ = 0.28;
  } else if (state.isMounted) {
    // Riding pose on top of animal mount!
    const bounce = state.isMoving ? Math.abs(Math.sin(time * (state.isSprinting ? 14 : 10))) * 0.08 : Math.sin(time * 2.4) * 0.02;
    targetRootY += bounce;
    targetLL = -0.75;
    targetRL = -0.75;
    targetLLZ = -0.35;
    targetRLZ = 0.35;
    targetLA = -0.65;
    targetRA = state.hasDrink ? -0.9 : -0.65;
    if (state.emote === 'wave') {
      targetRA = -Math.PI * 0.85;
      targetRAZ = -0.45 + Math.sin(time * 10) * 0.35;
    } else if (state.emote === 'party' || state.emote === 'happy') {
      targetLA = -Math.PI * 0.8;
      targetRA = -Math.PI * 0.8;
    }
  } else if (state.emote === 'sit') {
    targetRootY = -0.14;
    targetLL = -Math.PI / 2.2;
    targetRL = -Math.PI / 2.2;
    targetLA = -0.45;
    targetRA = -0.45;
  } else {
    switch (state.emote) {
      // --- 8 DISTINCT DANCES ---
      case 'forro': {
        const beat = time * 7.5;
        targetRootY = Math.abs(Math.sin(beat)) * 0.09;
        targetRootRotZ = Math.sin(beat * 0.5) * 0.12;
        targetLA = -0.95 + Math.sin(beat) * 0.22;
        targetRA = -0.75 - Math.sin(beat) * 0.22;
        targetLAZ = 0.42;
        targetRAZ = -0.42;
        targetLL = Math.sin(beat) * 0.48;
        targetRL = -Math.sin(beat) * 0.48;
        targetHeadRotZ = Math.sin(beat * 0.5) * 0.14;
        break;
      }
      case 'piseiro': {
        const beat = time * 9.5;
        targetRootY = Math.abs(Math.sin(beat)) * 0.18;
        targetLA = -Math.PI * 0.55 + Math.sin(beat) * 0.65;
        targetRA = -Math.PI * 0.55 - Math.sin(beat) * 0.65;
        targetLAZ = 0.55;
        targetRAZ = -0.55;
        targetLL = Math.sin(beat) * 0.72;
        targetRL = -Math.sin(beat) * 0.72;
        targetHeadRotY = Math.sin(beat * 0.5) * 0.25;
        break;
      }
      case 'quadrilha': {
        const beat = time * 8;
        targetRootY = Math.abs(Math.sin(beat)) * 0.16;
        targetRootRotY = Math.sin(time * 2.4) * 1.4;
        targetLA = -Math.PI * 0.78;
        targetRA = -Math.PI * 0.78;
        targetLAZ = 0.5 + Math.sin(beat) * 0.25;
        targetRAZ = -0.5 - Math.sin(beat) * 0.25;
        targetLL = Math.sin(beat) * 0.55;
        targetRL = -Math.sin(beat) * 0.55;
        break;
      }
      case 'brega_funk': {
        const beat = time * 10;
        const drop = Math.sin(beat) > 0 ? 0.12 : -0.1;
        targetRootY = drop;
        targetRootRotZ = Math.cos(beat * 0.5) * 0.14;
        targetLA = -1.2 + Math.cos(beat) * 0.7;
        targetRA = -1.2 - Math.cos(beat) * 0.7;
        targetLAZ = 0.35;
        targetRAZ = -0.35;
        targetLL = Math.sin(beat) * 0.35;
        targetRL = -Math.sin(beat) * 0.35;
        targetHeadRotX = Math.sin(beat) * 0.22;
        break;
      }
      case 'samba': {
        const beat = time * 12;
        targetRootY = Math.abs(Math.sin(beat)) * 0.12;
        targetLA = -Math.PI * 0.72 + Math.sin(beat * 0.5) * 0.4;
        targetRA = -Math.PI * 0.72 - Math.sin(beat * 0.5) * 0.4;
        targetLAZ = 0.65;
        targetRAZ = -0.65;
        targetLL = Math.sin(beat) * 0.75;
        targetRL = -Math.sin(beat) * 0.75;
        targetHeadRotY = Math.sin(beat * 0.5) * 0.3;
        break;
      }
      case 'breakdance': {
        targetRootRotY = (time * 5.2) % (Math.PI * 2);
        targetRootY = 0.14 + Math.abs(Math.sin(time * 8)) * 0.15;
        targetLA = -Math.PI * 0.5;
        targetRA = -Math.PI * 0.5;
        targetLAZ = 1.1;
        targetRAZ = -1.1;
        targetLL = Math.sin(time * 10) * 0.85;
        targetRL = -Math.sin(time * 10) * 0.85;
        break;
      }
      case 'disco': {
        const beat = time * 6.5;
        const side = Math.sin(beat) > 0;
        targetRootY = Math.abs(Math.sin(beat)) * 0.1;
        targetRA = side ? -Math.PI * 0.88 : -0.3;
        targetRAZ = side ? -0.55 : -0.15;
        targetLA = side ? -0.3 : -Math.PI * 0.88;
        targetLAZ = side ? 0.15 : 0.55;
        targetRootRotZ = side ? -0.12 : 0.12;
        targetLL = Math.sin(beat) * 0.4;
        targetRL = -Math.sin(beat) * 0.4;
        break;
      }
      case 'robot': {
        const step = Math.floor(time * 4);
        const mod = step % 4;
        targetLA = mod === 0 ? -1.4 : mod === 2 ? -0.4 : -0.9;
        targetRA = mod === 1 ? -1.4 : mod === 3 ? -0.4 : -0.9;
        targetLAZ = mod % 2 === 0 ? 0.75 : 0.2;
        targetRAZ = mod % 2 === 1 ? -0.75 : -0.2;
        targetHeadRotY = mod === 0 ? -0.35 : mod === 2 ? 0.35 : 0;
        break;
      }

      // --- 16 EMOTIONS & SOCIAL ACTIONS ---
      case 'happy': {
        targetRootY = Math.abs(Math.sin(time * 7)) * 0.18;
        targetLA = -Math.PI * 0.78;
        targetRA = -Math.PI * 0.78;
        targetLAZ = 0.45;
        targetRAZ = -0.45;
        break;
      }
      case 'love': {
        targetRootRotZ = Math.sin(time * 3.5) * 0.12;
        targetHeadRotZ = Math.sin(time * 3.5) * 0.18;
        targetLA = -1.1;
        targetRA = -1.1;
        targetLAZ = -0.22;
        targetRAZ = 0.22;
        break;
      }
      case 'laugh': {
        targetRootY = Math.abs(Math.sin(time * 15)) * 0.08;
        targetHeadRotX = -0.22 + Math.sin(time * 15) * 0.14;
        targetLA = -0.75;
        targetRA = -0.75;
        break;
      }
      case 'sad': {
        targetHeadY = 1.18;
        targetHeadRotX = 0.28;
        targetLA = 0.1;
        targetRA = 0.1;
        targetLAZ = 0.05;
        targetRAZ = -0.05;
        break;
      }
      case 'cry': {
        targetHeadY = 1.19;
        targetHeadRotX = 0.22 + Math.sin(time * 9) * 0.06;
        targetLA = -1.55;
        targetRA = -1.55;
        targetLAZ = -0.25;
        targetRAZ = 0.25;
        break;
      }
      case 'angry': {
        const stomp = time * 13;
        targetRootY = Math.abs(Math.sin(stomp)) * 0.07;
        targetHeadRotX = 0.12;
        targetLA = -0.8 + Math.sin(stomp) * 0.35;
        targetRA = -0.8 - Math.sin(stomp) * 0.35;
        targetLAZ = 0.48;
        targetRAZ = -0.48;
        targetLL = Math.sin(stomp) * 0.4;
        targetRL = -Math.sin(stomp) * 0.4;
        break;
      }
      case 'surprised': {
        targetRootY = 0.12;
        targetHeadRotX = -0.16;
        targetLA = -Math.PI * 0.72;
        targetRA = -Math.PI * 0.72;
        targetLAZ = 0.65;
        targetRAZ = -0.65;
        break;
      }
      case 'shy': {
        targetHeadRotY = Math.sin(time * 3) * 0.22;
        targetHeadRotX = 0.14;
        targetLA = -1.15;
        targetRA = -1.15;
        targetLAZ = -0.2;
        targetRAZ = 0.2;
        targetLLZ = 0.12;
        targetRLZ = -0.12;
        break;
      }
      case 'cool': {
        targetRootRotZ = -0.09;
        targetLA = -Math.PI * 0.42;
        targetLAZ = 0.6;
        targetRA = -Math.PI * 0.78;
        targetRAZ = -0.48;
        targetHeadRotY = -0.22;
        break;
      }
      case 'sleepy': {
        targetHeadY = 1.18;
        targetHeadRotX = 0.26 + Math.sin(time * 1.8) * 0.1;
        targetRootRotZ = Math.sin(time * 1.4) * 0.08;
        break;
      }
      case 'scared': {
        const shiver = Math.sin(time * 28) * 0.08;
        targetRootRotZ = shiver;
        targetHeadRotY = shiver * 1.4;
        targetLA = -1.35;
        targetRA = -1.35;
        targetLAZ = 0.35;
        targetRAZ = -0.35;
        break;
      }
      case 'party': {
        const beat = time * 9;
        targetRootY = Math.abs(Math.sin(beat)) * 0.2;
        targetLA = -Math.PI * 0.85;
        targetRA = -Math.PI * 0.75;
        targetLAZ = 0.45 + Math.sin(beat) * 0.25;
        targetRAZ = -0.45;
        break;
      }
      case 'wave': {
        targetRA = -Math.PI * 0.85;
        targetRAZ = -0.45 + Math.sin(time * 11) * 0.38;
        targetHeadRotY = 0.16;
        break;
      }
      case 'kiss': {
        targetRA = -Math.PI * 0.62;
        targetRAZ = -0.15;
        targetHeadRotX = 0.08 + Math.sin(time * 6) * 0.07;
        break;
      }
      case 'toast': {
        // Celebratory glass/bottle clink toast animation!
        const clink = Math.sin(time * 9.5);
        const hop = Math.abs(Math.sin(time * 4.8));
        targetRootY = hop * 0.14;
        targetRootRotZ = Math.sin(time * 4.8) * 0.1;
        targetRA = -2.35 + clink * 0.24;
        targetRAZ = -0.32 + Math.cos(time * 9.5) * 0.18;
        targetLA = -1.6 + Math.sin(time * 5.5) * 0.22;
        targetLAZ = 0.42;
        targetHeadRotX = -0.14 + Math.abs(clink) * 0.08;
        targetHeadRotZ = Math.sin(time * 4.8) * 0.14;
        break;
      }
      case 'drink_gulp': {
        // Raising bottle/cachaça to mouth and tilting head back!
        const gulp = Math.sin(time * 8);
        targetRA = -2.25 + gulp * 0.15;
        targetRAZ = 0.25;
        targetHeadRotX = -0.32 + gulp * 0.08;
        targetRootRotZ = Math.sin(time * 3.5) * 0.06;
        break;
      }
      case 'eat': {
        // Raising food to mouth with joyful chewing bounce!
        const chew = Math.sin(time * 13);
        targetRA = -1.72 + chew * 0.22;
        targetRAZ = 0.28;
        targetHeadRotX = 0.1 + Math.abs(chew) * 0.08;
        targetRootY = Math.abs(chew) * 0.04;
        break;
      }
      case 'hug': {
        // Warm open-arm social hug!
        const squeeze = Math.sin(time * 6) * 0.12;
        targetLA = -1.35;
        targetRA = -1.35;
        targetLAZ = -0.35 + squeeze;
        targetRAZ = 0.35 - squeeze;
        targetRootRotZ = Math.sin(time * 3) * 0.08;
        targetHeadRotZ = 0.14;
        break;
      }
      case 'attack_swing': {
        // Vigorous overhead / diagonal bonk swing with porrete, martelo, taco, peixeira, garrafada!
        const sw = Math.sin(time * 22);
        targetRootRotY = sw * 0.62;
        targetRootRotX = 0.16;
        targetRA = -1.65 + sw * 1.35;
        targetRAZ = -0.35 - sw * 0.35;
        targetLA = -0.6;
        targetLAZ = 0.55;
        targetRootY = 0.08 + Math.abs(sw) * 0.08;
        break;
      }
      case 'attack_punch': {
        // Fast alternating punch / slap flurry!
        const pBeat = Math.sin(time * 26);
        targetRootRotY = pBeat * 0.45;
        targetRA = -1.35 - Math.max(0, pBeat) * 0.65;
        targetLA = -1.35 + Math.min(0, pBeat) * 0.65;
        targetRAZ = -0.25;
        targetLAZ = 0.25;
        targetRootRotX = 0.14;
        break;
      }
      case 'attack_kick': {
        // Flying Voadora kick!
        targetRootY = 0.48;
        targetRootRotX = -0.58;
        targetRL = -1.45;
        targetLL = -0.65;
        targetLA = -1.1;
        targetRA = -1.1;
        targetLAZ = 0.7;
        targetRAZ = -0.7;
        break;
      }
      case 'attack_shoot': {
        // Aiming + punchy recoil for pistola / estilingue / chinelo / bomba!
        const rec = Math.abs(Math.sin(time * 18)) * 0.35;
        targetRA = -1.52 - rec;
        targetRAZ = -0.12;
        targetLA = -0.8;
        targetRootRotY = -0.25;
        targetHeadRotY = 0.22;
        break;
      }
      case 'hit_stun': {
        // Knocked back comic impact recoil!
        targetRootRotX = -0.34;
        targetRootRotZ = Math.sin(time * 32) * 0.28;
        targetLA = -1.4;
        targetRA = -1.4;
        targetLAZ = 0.85;
        targetRAZ = -0.85;
        targetHeadRotX = -0.35;
        break;
      }
      default: {
        const holdingSomething = Boolean(state.hasDrink || held || equippedWeapon);
        if (state.isMoving) {
          const walkSpeed = state.isSprinting ? 14 : 10.5;
          const walk = time * walkSpeed;
          targetLL = Math.sin(walk) * 0.7;
          targetRL = -Math.sin(walk) * 0.7;
          targetLA = -Math.sin(walk) * 0.6;
          targetRA = holdingSomething ? -0.92 : Math.sin(walk) * 0.6;
          targetRootY += Math.abs(Math.sin(walk)) * 0.07;
          targetHeadRotZ = Math.sin(walk) * 0.05;
        } else {
          // Cute idle breathing
          targetHeadY = 1.24 + Math.sin(time * 2.8) * 0.018;
          if (holdingSomething) targetRA = -0.92;
        }
      }
    }
  }

  // Dynamic Sertão Wind Effect on Avatar posture & head (disabled when KO flat on ground)
  const windStr = isDead ? 0 : state.windStrength || 0;
  if (windStr > 0.04) {
    const gustPulse = Math.sin(time * 5.2) * 0.04 * windStr;
    targetRootRotZ += (state.windSwayZ || 0) * 0.13 + gustPulse;
    targetHeadRotZ += (state.windSwayZ || 0) * 0.1 + gustPulse * 1.2;
    targetHeadRotX += (state.windSwayX || 0) * 0.08;
  }

  // Authentic Drunk Wobble, Stagger & Head Sway!
  if (!isDead && drunkRatio > 0.02) {
    const wobble = Math.sin(time * 2.7) * drunkRatio;
    const wobble2 = Math.cos(time * 4.1) * drunkRatio;
    targetRootRotZ += wobble * (state.isMoving ? 0.3 : 0.2);
    targetHeadRotZ += wobble2 * 0.28;
    targetHeadRotX += Math.sin(time * 2.1) * drunkRatio * 0.16;
    if (state.isMoving && !state.isMounted) {
      targetLAZ += 0.25 * drunkRatio;
      targetRAZ -= 0.25 * drunkRatio;
    }
  }

  const lerp = Math.min(1, dt * 13);
  p.bodyRoot.position.y += (targetRootY - p.bodyRoot.position.y) * lerp;
  p.bodyRoot.rotation.x += (targetRootRotX - p.bodyRoot.rotation.x) * lerp;
  p.bodyRoot.rotation.y += (targetRootRotY - p.bodyRoot.rotation.y) * lerp;
  p.bodyRoot.rotation.z += (targetRootRotZ - p.bodyRoot.rotation.z) * lerp;
  p.head.position.y += (targetHeadY - p.head.position.y) * lerp;
  p.head.rotation.y += (targetHeadRotY - p.head.rotation.y) * lerp;
  p.head.rotation.x += (targetHeadRotX - p.head.rotation.x) * lerp;
  p.head.rotation.z += (targetHeadRotZ - p.head.rotation.z) * lerp;
  p.leftArm.rotation.x += (targetLA - p.leftArm.rotation.x) * lerp;
  p.rightArm.rotation.x += (targetRA - p.rightArm.rotation.x) * lerp;
  p.leftArm.rotation.z += (targetLAZ - p.leftArm.rotation.z) * lerp;
  p.rightArm.rotation.z += (targetRAZ - p.rightArm.rotation.z) * lerp;
  p.leftLeg.rotation.x += (targetLL - p.leftLeg.rotation.x) * lerp;
  p.rightLeg.rotation.x += (targetRL - p.rightLeg.rotation.x) * lerp;
  p.leftLeg.rotation.z += (targetLLZ - p.leftLeg.rotation.z) * lerp;
  p.rightLeg.rotation.z += (targetRLZ - p.rightLeg.rotation.z) * lerp;
}

export function createCombatProjectileMesh(weaponId: WeaponId): THREE.Group {
  const g = new THREE.Group();
  if (weaponId === 'chinelo') {
    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.06, 0.46),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.45 })
    );
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.08, 0.06),
      new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
    );
    strap.position.set(0, 0.05, 0.05);
    g.add(sole, strap);
  } else if (weaponId === 'bomba') {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.5, roughness: 0.3 })
    );
    const spark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.09, 0),
      new THREE.MeshBasicMaterial({ color: '#fb923c' })
    );
    spark.position.y = 0.25;
    g.add(ball, spark);
  } else if (weaponId === 'pistola') {
    const bolt = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.45, 6, 8),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    bolt.rotation.x = Math.PI / 2;
    g.add(bolt);
  } else {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.13, 0),
      new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.9 })
    );
    g.add(rock);
  }
  return g;
}

export type ParticleKind =
  | 'confetti'
  | 'heart'
  | 'neon'
  | 'tear'
  | 'angry'
  | 'sleep'
  | 'music'
  | 'sparkle'
  | 'firework'
  | 'dust'
  | 'hiccup'
  | 'toast_glint'
  | 'hit'
  | 'explosion';

interface ParticleItem {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

export class ParticleManager {
  private scene: THREE.Scene;
  private particles: ParticleItem[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  spawnBurst(pos: THREE.Vector3, type: ParticleKind = 'confetti', count = 24): void {
    const colorMap: Record<ParticleKind, number[]> = {
      heart: [0xec4899, 0xf43f5e, 0xfb7185],
      neon: [0x22d3ee, 0xec4899, 0xa855f7, 0xfacc15],
      confetti: [0xf97316, 0xec4899, 0x22c55e, 0x38bdf8, 0xfacc15],
      tear: [0x38bdf8, 0x7dd3fc, 0x0ea5e9],
      angry: [0xef4444, 0xf97316, 0xdc2626],
      sleep: [0xa5b4fc, 0xc4b5fd, 0xe0e7ff],
      music: [0xfacc15, 0xec4899, 0x22d3ee, 0x4ade80],
      sparkle: [0xfef08a, 0xfbbf24, 0xffffff],
      firework: [0xfacc15, 0xf97316, 0xec4899, 0x22d3ee, 0x4ade80, 0xa855f7],
      dust: [0xd99b5e, 0xc97b38, 0xe8c391, 0xb86f2d],
      hiccup: [0xf472b6, 0xfde047, 0x38bdf8],
      toast_glint: [0xfef08a, 0xfacc15, 0xf59e0b, 0xffffff, 0xfde68a],
      hit: [0xef4444, 0xfacc15, 0xffffff, 0xf97316],
      explosion: [0xef4444, 0xf97316, 0xfacc15, 0xfde047, 0x1e293b],
    };
    const colors = colorMap[type];

    for (let i = 0; i < count; i++) {
      const isFirework = type === 'firework' || type === 'explosion';
      const isDust = type === 'dust';
      const isToastGlint = type === 'toast_glint';
      const geo = isFirework
        ? new THREE.SphereGeometry(0.24, 6, 6)
        : isDust
        ? new THREE.SphereGeometry(0.14 + Math.random() * 0.08, 6, 6)
        : isToastGlint
        ? new THREE.OctahedronGeometry(0.13 + Math.random() * 0.07, 0)
        : type === 'heart' || type === 'tear' || type === 'sleep' || type === 'hiccup'
        ? new THREE.SphereGeometry(0.1, 8, 8)
        : type === 'sparkle' || type === 'angry'
        ? new THREE.OctahedronGeometry(0.11, 0)
        : new THREE.BoxGeometry(0.14, 0.14, 0.04);
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: isDust ? 0.55 : 1,
      });
      const mesh = new THREE.Mesh(geo, mat);

      if (isFirework) {
        mesh.position.set(pos.x, pos.y, pos.z);
        this.scene.add(mesh);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 5.5 + Math.random() * 6.5;
        this.particles.push({
          mesh,
          vx: Math.sin(phi) * Math.cos(theta) * speed,
          vy: Math.cos(phi) * speed + 1.5,
          vz: Math.sin(phi) * Math.sin(theta) * speed,
          life: 1.5 + Math.random() * 0.8,
          maxLife: 2.3,
          gravity: 3.4,
        });
        continue;
      }

      if (isDust) {
        mesh.position.set(
          pos.x + (Math.random() - 0.5) * 0.85,
          0.12 + Math.random() * 0.28,
          pos.z + (Math.random() - 0.5) * 0.85
        );
        this.scene.add(mesh);
        this.particles.push({
          mesh,
          vx: (Math.random() - 0.5) * 2.2,
          vy: 0.45 + Math.random() * 0.9,
          vz: (Math.random() - 0.5) * 2.2,
          life: 0.75 + Math.random() * 0.55,
          maxLife: 1.3,
          gravity: 0.35,
        });
        continue;
      }

      if (isToastGlint) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
        const radial = 1.4 + Math.random() * 2.8;
        mesh.position.set(
          pos.x + (Math.random() - 0.5) * 0.45,
          pos.y + 1.65 + Math.random() * 0.35,
          pos.z + (Math.random() - 0.5) * 0.45
        );
        this.scene.add(mesh);
        this.particles.push({
          mesh,
          vx: Math.cos(ang) * radial,
          vy: 2.4 + Math.random() * 2.6,
          vz: Math.sin(ang) * radial,
          life: 1.3 + Math.random() * 0.7,
          maxLife: 2.0,
          gravity: 1.9,
        });
        continue;
      }

      mesh.position.set(
        pos.x + (Math.random() - 0.5) * 1.2,
        pos.y + 1.5 + Math.random() * 0.7,
        pos.z + (Math.random() - 0.5) * 1.2
      );
      this.scene.add(mesh);

      const floatUp =
        type === 'heart' ||
        type === 'sleep' ||
        type === 'music' ||
        type === 'sparkle' ||
        type === 'hiccup';
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * (type === 'sleep' || type === 'hiccup' ? 1.0 : 3.2),
        vy: floatUp ? 1.5 + Math.random() * 1.6 : type === 'tear' ? 0.8 + Math.random() : 2.6 + Math.random() * 3.2,
        vz: (Math.random() - 0.5) * (type === 'sleep' || type === 'hiccup' ? 1.0 : 3.2),
        life: 1.5 + Math.random() * 0.9,
        maxLife: 2.2,
        gravity: floatUp ? -0.3 : type === 'tear' ? 3.5 : 4.2,
      });
    }
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 5;
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
    }
  }

  clear(): void {
    this.particles.forEach((p) => {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    });
    this.particles = [];
  }
}
