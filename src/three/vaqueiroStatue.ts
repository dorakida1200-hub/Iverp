import * as THREE from 'three';
import { createMountMesh } from './animals';
import { createSignTexture } from './helpers';

const REAL_FACE_PHOTO_URL = '/assets/aistudio/WhatsApp_Image_2026-12-08_at_21.15.38_e77c5132.jpeg';

/**
 * Loads the user's exact photograph onto a high-res oval-masked 2D CanvasTexture
 * with ZERO facial alteration, ZERO color filtering, and ZERO 3D stylization.
 */
function createRealFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);

  if (!ctx) return tex;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Smooth head/face oval clip preserving hair, ear, eyes, nose, mouth, and beard untouched
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(256, 320, 232, 294, 0, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    // Crop directly around the user's head/face in the vertical portrait photo without stretching
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const sx = iw * 0.25;
    const sy = ih * 0.0;
    const sw = iw * 0.75;
    const sh = ih * 0.62;

    // Aspect-preserving cover draw so facial proportions remain 100% faithful to the photo
    const srcAspect = sw / sh;
    const dstAspect = canvas.width / canvas.height;
    let drawW = canvas.width;
    let drawH = canvas.height;
    let dx = 0;
    let dy = 0;
    if (srcAspect > dstAspect) {
      drawH = canvas.height;
      drawW = drawH * srcAspect;
      dx = (canvas.width - drawW) * 0.55;
    } else {
      drawW = canvas.width;
      drawH = drawW / srcAspect;
      dy = (canvas.height - drawH) * 0.42;
    }

    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, drawW, drawH);
    ctx.restore();

    // Clean subtle leather-gold thin rim around the cutout edge for monument polish
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.78)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(256, 320, 232, 294, 0, 0, Math.PI * 2);
    ctx.stroke();

    tex.needsUpdate = true;
  };
  img.src = REAL_FACE_PHOTO_URL;
  return tex;
}

/**
 * Builds the heroic 3D Vaquejada Statue standing upright atop a 3D Jumento:
 * - Standing in full 3D northeastern vaquejada leather attire (gibão, peitoral, perneiras, botas, fivela, chapéu de couro)
 * - Open arms pose with right hand raised high gripping a flowing 3D vaqueiro whip (chicote)
 * - Face rendered as the exact untouched 2D real photo (NOT 3D-stylized)
 */
export function createVaqueiroStatue(maxAnisotropy = 4): THREE.Group {
  const monument = new THREE.Group();
  monument.userData.isVaqueiroStatue = true;

  // =========================================================================
  // 1. GRANITE MONUMENT PEDESTAL & PLAQUE
  // =========================================================================
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78, metalness: 0.08 });
  const graniteLightMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65, metalness: 0.1 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.26, metalness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.18, metalness: 0.92 });

  const baseStep = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.25, 0.34, 8), graniteMat);
  baseStep.position.y = 0.17;
  baseStep.castShadow = true;
  baseStep.receiveShadow = true;
  monument.add(baseStep);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.68, 1.82, 0.66, 8), graniteLightMat);
  plinth.position.y = 0.67;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  monument.add(plinth);

  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.055, 10, 24), bronzeMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 1.0;
  monument.add(trimRing);

  // Commemorative Monument Plaque
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.95, 0.44),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('VAQUEIRO DE MOSSORÓ 🤠', '#451a03', '#fef3c7', '#facc15', 512, 128, maxAnisotropy),
    })
  );
  plaque.position.set(0, 0.68, 1.76);
  monument.add(plaque);

  // Two warm decorative monument uplight sconces on pedestal corners
  [-1.25, 1.25].forEach((lx) => {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 10), bronzeMat);
    housing.position.set(lx, 0.38, 1.48);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bulb.position.set(lx, 0.49, 1.48);
    monument.add(housing, bulb);
  });

  // =========================================================================
  // 2. HEROIC 3D JUMENTO (DONKEY) ON THE PEDESTAL
  // =========================================================================
  const donkeyScale = 1.42;
  const donkey = createMountMesh('jumento');
  donkey.scale.setScalar(donkeyScale);
  donkey.position.set(0, 1.0, 0);
  // Slight noble 3/4 angle for the donkey while the vaqueiro faces directly forward
  donkey.rotation.y = 0.18;
  monument.add(donkey);

  // Reinforced Vaquejada Leather Saddle Platform atop the Jumento's back
  const leatherMain = new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.5, metalness: 0.08 });
  const leatherDark = new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.56, metalness: 0.06 });
  const leatherTan = new THREE.MeshStandardMaterial({ color: 0xc27834, roughness: 0.48, metalness: 0.06 });
  const denimMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.82 });
  const bandanaMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.62 });

  const saddleY = 1.0 + 1.2 * donkeyScale; // ~2.70m above ground
  const saddlePad = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.14, 1.25), leatherDark);
  saddlePad.position.set(0, saddleY, 0.02);
  saddlePad.castShadow = true;
  monument.add(saddlePad);

  const saddleTrim = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.05, 1.29), bronzeMat);
  saddleTrim.position.set(0, saddleY + 0.06, 0.02);
  monument.add(saddleTrim);

  // =========================================================================
  // 3. 3D VAQUEIRO STATUE STANDING UPRIGHT ON TOP OF THE JUMENTO
  // =========================================================================
  const vaqueiro = new THREE.Group();
  vaqueiro.position.set(0, saddleY + 0.08, 0.02);

  // --- LEGS: Jeans + Sculpted 3D Leather Perneiras (Vaquejada Chaps) + Boots + Golden Spurs ---
  [-0.24, 0.24].forEach((lx) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(lx, 0, 0);

    // Vaquejada leather boot planted firmly on the donkey saddle
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.4), leatherDark);
    bootSole.position.set(0, 0.05, 0.06);
    bootSole.castShadow = true;
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.105, 0.36, 12), leatherDark);
    bootShaft.position.set(0, 0.24, 0);
    bootShaft.castShadow = true;

    // Golden spur (espora) on boot heel
    const spurBand = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12), goldMat);
    spurBand.rotation.x = Math.PI / 2;
    spurBand.position.set(0, 0.1, -0.02);
    const spurRowel = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), goldMat);
    spurRowel.position.set(0, 0.1, -0.17);

    // Denim leg + Vaquejada Leather Perneira (chaps armor wrap)
    const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.115, 0.72, 12), denimMat);
    upperLeg.position.set(0, 0.72, 0);
    upperLeg.castShadow = true;

    const perneira = new THREE.Mesh(
      new THREE.CylinderGeometry(0.148, 0.128, 0.66, 12, 1, false, -Math.PI * 0.65, Math.PI * 1.3),
      leatherMain
    );
    perneira.position.set(0, 0.72, 0.015);
    perneira.castShadow = true;

    // Stitched leather knee guard pad
    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), leatherTan);
    kneePad.scale.set(1.05, 1.15, 0.55);
    kneePad.position.set(0, 0.62, 0.12);

    legGroup.add(bootSole, bootShaft, spurBand, spurRowel, upperLeg, perneira, kneePad);
    vaqueiro.add(legGroup);
  });

  // --- PELVIS & WIDE VAQUEJADA BELT WITH GOLDEN BUCKLE ---
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.34, 0.28, 14), denimMat);
  hips.position.y = 1.14;
  hips.scale.set(1.12, 1, 0.82);
  hips.castShadow = true;
  vaqueiro.add(hips);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.39, 0.13, 16), leatherDark);
  belt.position.y = 1.24;
  belt.scale.set(1.12, 1, 0.85);
  vaqueiro.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.07), goldMat);
  buckle.position.set(0, 1.24, 0.34);
  const buckleInner = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.08), bronzeMat);
  buckleInner.position.set(0, 1.24, 0.345);
  vaqueiro.add(buckle, buckleInner);

  // --- TORSO: 3D GIBÃO DE COURO (TRADITIONAL VAQUEJADA LEATHER JACKET) ---
  const gibao = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.36, 0.9, 16), leatherMain);
  gibao.position.y = 1.72;
  gibao.scale.set(1.14, 1, 0.78);
  gibao.castShadow = true;
  vaqueiro.add(gibao);

  // Carved Peitoral de Couro (ornate vaquejada chest plate)
  const peitoral = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 0.14), leatherDark);
  peitoral.position.set(0, 1.78, 0.31);
  peitoral.castShadow = true;
  vaqueiro.add(peitoral);

  // Decorative tan leather V-trim & golden brass studs down the gibão front
  const chestV = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.42, 3), leatherTan);
  chestV.rotation.x = Math.PI;
  chestV.scale.set(1.1, 1, 0.25);
  chestV.position.set(0, 1.76, 0.39);
  vaqueiro.add(chestV);

  for (let i = 0; i < 4; i++) {
    const studL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), goldMat);
    studL.position.set(-0.26, 1.54 + i * 0.15, 0.39);
    const studR = studL.clone();
    studR.position.x = 0.26;
    vaqueiro.add(studL, studR);
  }

  // Sculpted Leather Shoulder Pads (Ombreiras de Gibão)
  [-0.52, 0.52].forEach((sx) => {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), leatherDark);
    shoulder.scale.set(1.1, 0.82, 0.95);
    shoulder.position.set(sx, 2.08, 0);
    shoulder.castShadow = true;
    vaqueiro.add(shoulder);
  });

  // Vibrant Red Vaqueiro Bandana around the neck
  const bandana = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.075, 10, 18), bandanaMat);
  bandana.rotation.x = Math.PI / 2;
  bandana.position.set(0, 2.2, 0.04);
  const bandanaTip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.3, 4), bandanaMat);
  bandanaTip.rotation.x = Math.PI;
  bandanaTip.scale.set(1.1, 1, 0.32);
  bandanaTip.position.set(0, 2.03, 0.34);
  vaqueiro.add(bandana, bandanaTip);

  // --- LEFT ARM: WIDE OPEN ARM (BRAÇO ABERTO!) ---
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.54, 2.05, 0);
  // Wide open welcoming gesture, angled slightly upward and open
  leftArmPivot.rotation.z = -1.25;
  leftArmPivot.rotation.y = 0.18;

  const leftSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.62, 8, 12), leatherMain);
  leftSleeve.position.y = -0.34;
  leftSleeve.castShadow = true;
  const leftCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.16, 10), leatherTan);
  leftCuff.position.y = -0.66;
  const leftGlove = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), leatherDark);
  leftGlove.scale.set(1.1, 1.25, 0.72);
  leftGlove.position.y = -0.8;
  leftArmPivot.add(leftSleeve, leftCuff, leftGlove);
  vaqueiro.add(leftArmPivot);

  // --- RIGHT ARM: OPEN & RAISED HIGH HOLDING THE 3D WHIP (CHICOTE!) ---
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.54, 2.05, 0);
  // Open outward & raised high into the sky!
  rightArmPivot.rotation.z = 2.32;
  rightArmPivot.rotation.y = -0.15;

  const rightSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.64, 8, 12), leatherMain);
  rightSleeve.position.y = -0.35;
  rightSleeve.castShadow = true;
  const rightCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.16, 10), leatherTan);
  rightCuff.position.y = -0.68;
  const rightGlove = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 10), leatherDark);
  rightGlove.position.y = -0.82;

  // 3D VAQUEIRO WHIP (CHICOTE) HELD IN THE RAISED HAND!
  const whipGroup = new THREE.Group();
  whipGroup.position.set(0, -0.86, 0.04);
  whipGroup.rotation.z = -0.75;

  // Braided wooden/leather handle + gold ferrule
  const whipHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 0.52, 10), leatherDark);
  whipHandle.position.y = -0.18;
  whipHandle.castShadow = true;
  const whipFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.08, 10), goldMat);
  whipFerrule.position.y = -0.44;
  const whipPommel = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), goldMat);
  whipPommel.position.y = 0.08;
  whipGroup.add(whipHandle, whipFerrule, whipPommel);

  // Flowing 3D braided leather whip lash arcing dynamically through the air!
  const lashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.46, 0),
    new THREE.Vector3(0.24, -0.92, 0.14),
    new THREE.Vector3(0.68, -1.22, 0.28),
    new THREE.Vector3(1.12, -1.04, 0.12),
    new THREE.Vector3(1.42, -0.64, -0.14),
    new THREE.Vector3(1.56, -0.25, -0.05),
  ]);
  const whipLash = new THREE.Mesh(
    new THREE.TubeGeometry(lashCurve, 28, 0.026, 8, false),
    leatherTan
  );
  whipLash.castShadow = true;
  whipGroup.add(whipLash);

  // Red vaquejada popper tassel at the tip of the whip
  const whipTassel = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 8), bandanaMat);
  whipTassel.position.set(1.58, -0.2, -0.04);
  whipTassel.rotation.z = -0.45;
  whipGroup.add(whipTassel);

  rightArmPivot.add(rightSleeve, rightCuff, rightGlove, whipGroup);
  vaqueiro.add(rightArmPivot);

  // =========================================================================
  // 4. REAL 2D PHOTOGRAPH FACE (UNMODIFIED PHOTO — NOT 3D STYLIZED!)
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.74, 0.04);

  // Neck connector
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.26, 12), leatherDark);
  neck.position.set(0, -0.46, -0.02);
  headGroup.add(neck);

  // Exact real 2D face photo plane (MeshBasicMaterial keeps exact real colors & features untouched!)
  const realFaceTex = createRealFaceTexture(maxAnisotropy);
  const facePhotoPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 1.14),
    new THREE.MeshBasicMaterial({
      map: realFaceTex,
      transparent: true,
      alphaTest: 0.06,
      side: THREE.FrontSide,
    })
  );
  facePhotoPlane.position.set(0, 0.04, 0.04);
  headGroup.add(facePhotoPlane);

  // Clean carved wooden/leather oval backing behind the 2D photo plane so rear views look great
  const photoBacking = new THREE.Mesh(
    new THREE.CircleGeometry(0.45, 32),
    leatherDark
  );
  photoBacking.scale.set(1.0, 1.24, 1);
  photoBacking.position.set(0, 0.04, 0.02);
  photoBacking.rotation.y = Math.PI;
  headGroup.add(photoBacking);

  // Subtle golden medallion edge backing behind the plane
  const photoRim = new THREE.Mesh(
    new THREE.RingGeometry(0.44, 0.48, 32),
    bronzeMat
  );
  photoRim.scale.set(1.0, 1.24, 1);
  photoRim.position.set(0, 0.04, 0.025);
  photoRim.rotation.y = Math.PI;
  headGroup.add(photoRim);

  // =========================================================================
  // 5. 3D CHAPÉU DE COURO DE VAQUEIRO (CROWNED ABOVE/BEHIND SO FACE IS 100% CLEAR!)
  // =========================================================================
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.58, -0.08);
  // Tilted heroically back so the entire real photo hair, forehead & face remain 100% uncovered!
  hatGroup.rotation.x = -0.38;

  // Curved authentic northeastern vaqueiro leather brim
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.66, 0.06, 22), leatherMain);
  hatBrim.scale.set(1.12, 1, 0.88);
  hatBrim.castShadow = true;

  // Upturned front brim fold (classic chapéu de vaqueiro do sertão!)
  const frontFold = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.07), leatherTan);
  frontFold.position.set(0, 0.1, 0.48);
  frontFold.rotation.x = -0.35;

  // Rounded leather dome crown
  const hatCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    leatherDark
  );
  hatCrown.scale.set(1.04, 0.92, 0.95);
  hatCrown.position.y = 0.02;
  hatCrown.castShadow = true;

  // Golden embroidered leather hatband
  const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.036, 8, 22), goldMat);
  hatBand.rotation.x = Math.PI / 2;
  hatBand.position.y = 0.07;

  hatGroup.add(hatBrim, frontFold, hatCrown, hatBand);
  headGroup.add(hatGroup);

  vaqueiro.add(headGroup);
  monument.add(vaqueiro);

  // Store subtle whip pivot for gentle lively breeze sway
  monument.userData.whipGroup = whipGroup;

  return monument;
}
