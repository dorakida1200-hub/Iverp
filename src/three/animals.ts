import * as THREE from 'three';
import type { MountId, MountPivots, PetId } from '../types';
import { createContactShadowTexture } from './helpers';

function toyMat(color: string | number, roughness = 0.34, metalness = 0.04): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0.32,
    clearcoatRoughness: 0.35,
  });
}

function addCuteEyes(
  head: THREE.Object3D,
  xOffset: number,
  y: number,
  z: number,
  radius = 0.088
): THREE.Group[] {
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.1 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.65 });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
  const eyeGroups: THREE.Group[] = [];

  [-1, 1].forEach((side) => {
    const ex = side * xOffset;
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(ex, y, z);
    // Slightly angle outward along curved chibi face so eyes shine from front and 3/4 views
    eyeGroup.rotation.y = side * 0.28;

    // Bright white sclera backdrop so dark eye pops against ANY fur color
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.12, 14, 14), scleraMat);
    sclera.scale.set(1.0, 1.08, 0.55);
    eyeGroup.add(sclera);

    // Big glossy dark kawaii pupil
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.88, 14, 14), eyeMat);
    pupil.scale.set(1.0, 1.06, 0.55);
    pupil.position.set(0, 0, radius * 0.24);
    eyeGroup.add(pupil);

    // Primary starlight sparkle
    const bigGlint = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.32, 8, 8), glintMat);
    bigGlint.position.set(radius * 0.28, radius * 0.3, radius * 0.72);
    eyeGroup.add(bigGlint);

    // Secondary lower sparkle
    const smallGlint = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.16, 8, 8), glintMat);
    smallGlint.position.set(-radius * 0.24, -radius * 0.24, radius * 0.72);
    eyeGroup.add(smallGlint);

    head.add(eyeGroup);
    eyeGroups.push(eyeGroup);

    // Cute tiny arched eyebrow above eye
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(radius * 0.14, radius * 0.65, 4, 6), browMat);
    brow.position.set(ex, y + radius * 1.32, z - 0.01);
    brow.rotation.z = Math.PI / 2 + side * -0.18;
    head.add(brow);

    // Rosy pink chibi cheek right below eye
    const blush = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.78, 10, 8), blushMat);
    blush.scale.set(1.28, 0.58, 0.35);
    blush.position.set(ex * 1.22, y - radius * 1.15, z - 0.03);
    blush.rotation.y = side * 0.32;
    head.add(blush);
  });

  return eyeGroups;
}

export function createMountMesh(mountType: Exclude<MountId, 'none'>): THREE.Group {
  const root = new THREE.Group();

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.3),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  // Palette & proportions per animal mount
  const configs: Record<
    Exclude<MountId, 'none'>,
    {
      fur: number;
      belly: number;
      snout: number;
      hoof: number;
      saddle: number;
      stripe: number;
      bodyScale: [number, number, number];
      legH: number;
      bodyY: number;
      metalness?: number;
    }
  > = {
    jumento: {
      fur: 0x94a3b8,
      belly: 0xf1f5f9,
      snout: 0xe2e8f0,
      hoof: 0x334155,
      saddle: 0xea580c,
      stripe: 0xfacc15,
      bodyScale: [0.52, 0.48, 0.84],
      legH: 0.62,
      bodyY: 0.78,
    },
    jegue_dourado: {
      fur: 0xfbbf24,
      belly: 0xfef3c7,
      snout: 0xfde68a,
      hoof: 0x92400e,
      saddle: 0xdc2626,
      stripe: 0xfef08a,
      bodyScale: [0.54, 0.5, 0.88],
      legH: 0.65,
      bodyY: 0.82,
      metalness: 0.48,
    },
    cavalo: {
      fur: 0x92400e,
      belly: 0xb45309,
      snout: 0x78350f,
      hoof: 0x1e293b,
      saddle: 0x7c2d12,
      stripe: 0xfbbf24,
      bodyScale: [0.56, 0.52, 0.96],
      legH: 0.78,
      bodyY: 0.96,
    },
    cachorro: {
      fur: 0xd97706,
      belly: 0xfef3c7,
      snout: 0xfde68a,
      hoof: 0xfef3c7,
      saddle: 0xef4444,
      stripe: 0x38bdf8,
      bodyScale: [0.54, 0.46, 0.84],
      legH: 0.52,
      bodyY: 0.68,
    },
    caramelo_turbo: {
      fur: 0xf59e0b,
      belly: 0xfffbeb,
      snout: 0xfef3c7,
      hoof: 0x38bdf8,
      saddle: 0x06b6d4,
      stripe: 0xfacc15,
      bodyScale: [0.56, 0.47, 0.88],
      legH: 0.55,
      bodyY: 0.72,
    },
    gato: {
      fur: 0xfb923c,
      belly: 0xfff7ed,
      snout: 0xffedd5,
      hoof: 0xffffff,
      saddle: 0xec4899,
      stripe: 0xa855f7,
      bodyScale: [0.52, 0.45, 0.82],
      legH: 0.5,
      bodyY: 0.66,
    },
    bode: {
      fur: 0xf8fafc,
      belly: 0xe2e8f0,
      snout: 0xf1f5f9,
      hoof: 0x334155,
      saddle: 0x10b981,
      stripe: 0xfacc15,
      bodyScale: [0.48, 0.45, 0.78],
      legH: 0.56,
      bodyY: 0.72,
    },
  };

  const cfg = configs[mountType];
  const isDonkey = mountType === 'jumento' || mountType === 'jegue_dourado';
  const isDog = mountType === 'cachorro' || mountType === 'caramelo_turbo';

  const furMat = toyMat(cfg.fur, cfg.metalness ? 0.24 : 0.36, cfg.metalness ?? 0.04);
  const bellyMat = toyMat(cfg.belly, 0.42);
  const snoutMat = toyMat(cfg.snout, 0.4);
  const hoofMat = toyMat(cfg.hoof, 0.48);
  const saddleMat = toyMat(cfg.saddle, 0.52);
  const stripeMat = toyMat(cfg.stripe, 0.45);
  const darkMat = toyMat(0x1e293b, 0.4);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = cfg.bodyY;

  // Chibi rounded torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), furMat);
  torso.scale.set(...cfg.bodyScale);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Cute belly patch
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 12), bellyMat);
  belly.scale.set(cfg.bodyScale[0] * 0.78, cfg.bodyScale[1] * 0.55, cfg.bodyScale[2] * 0.76);
  belly.position.y = -cfg.bodyScale[1] * 0.42;
  bodyGroup.add(belly);

  // Northeastern colorful saddle blanket (manta)
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.bodyScale[0] * 2.02, 0.14, cfg.bodyScale[2] * 0.96),
    saddleMat
  );
  blanket.position.y = cfg.bodyScale[1] * 0.74;
  blanket.castShadow = true;
  bodyGroup.add(blanket);

  const trim1 = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.bodyScale[0] * 2.06, 0.05, 0.12),
    stripeMat
  );
  trim1.position.set(0, cfg.bodyScale[1] * 0.78, cfg.bodyScale[2] * 0.34);
  const trim2 = trim1.clone();
  trim2.position.z = -cfg.bodyScale[2] * 0.34;
  bodyGroup.add(trim1, trim2);

  // Neck + Head Group
  const headGroup = new THREE.Group();
  const neckLift = mountType === 'cavalo' ? 0.56 : isDonkey || mountType === 'bode' ? 0.42 : 0.28;
  headGroup.position.set(0, cfg.bodyScale[1] * 0.45 + neckLift * 0.5, cfg.bodyScale[2] * 0.82);

  if (isDonkey || mountType === 'cavalo' || mountType === 'bode') {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, neckLift + 0.2, 12), furMat);
    neck.position.set(0, -neckLift * 0.25, -0.08);
    neck.rotation.x = 0.3;
    neck.castShadow = true;
    headGroup.add(neck);
  }

  // Cute oversized chibi animal head
  const headR = mountType === 'gato' || isDog ? 0.42 : 0.38;
  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(headR, 18, 16), furMat);
  headSphere.scale.set(1, 0.95, 1.06);
  headSphere.position.set(0, 0.14, 0.12);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // Snout / Muzzle
  const snout = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 0.52, 14, 12),
    snoutMat
  );
  snout.scale.set(1.02, 0.72, 0.92);
  snout.position.set(0, 0.02, 0.12 + headR * 0.88);
  headGroup.add(snout);

  // Cute Nose
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 10, 10),
    mountType === 'gato' ? toyMat(0xf472b6, 0.2) : darkMat
  );
  nose.scale.set(1.25, 0.85, 0.8);
  nose.position.set(0, 0.06, 0.12 + headR * 1.32);
  headGroup.add(nose);

  // Prominent glossy chibi eyes positioned cleanly ON the front surface of headSphere!
  const eyeZ = 0.12 + headR * 0.92;
  const eyeGroups = addCuteEyes(headGroup, headR * 0.47, 0.24, eyeZ, 0.085);

  const ears: THREE.Object3D[] = [];

  if (isDonkey) {
    // Signature big adorable donkey ears!
    const innerMat = toyMat(0xfda4af, 0.45);
    [-0.2, 0.2].forEach((ex) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(ex, 0.44, 0.06);
      earPivot.rotation.z = ex < 0 ? 0.22 : -0.22;
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.38, 6, 10), furMat);
      ear.position.y = 0.22;
      ear.castShadow = true;
      const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.28, 4, 8), innerMat);
      inner.position.set(0, 0.2, 0.055);
      earPivot.add(ear, inner);
      headGroup.add(earPivot);
      ears.push(earPivot);
    });
    // Tufted mane
    const maneMat = mountType === 'jegue_dourado' ? toyMat(0xfef08a, 0.2, 0.4) : darkMat;
    for (let i = 0; i < 4; i++) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), maneMat);
      tuft.position.set(0, 0.42 - i * 0.12, -0.05 - i * 0.1);
      headGroup.add(tuft);
    }
    if (mountType === 'jegue_dourado') {
      const crownStar = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.095, 0),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.85, metalness: 0.9, roughness: 0.15 })
      );
      crownStar.position.set(0, 0.46, 0.34);
      headGroup.add(crownStar);
    }
  } else if (mountType === 'cavalo') {
    [-0.18, 0.18].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 10), furMat);
      ear.position.set(ex, 0.48, 0.05);
      ear.rotation.z = ex < 0 ? 0.15 : -0.15;
      headGroup.add(ear);
      ears.push(ear);
    });
    // Flowing dark mane
    for (let i = 0; i < 6; i++) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), darkMat);
      tuft.position.set(0, 0.46 - i * 0.12, -0.02 - i * 0.11);
      headGroup.add(tuft);
    }
  } else if (isDog) {
    // Floppy caramelo ears
    const earMat = toyMat(0x92400e, 0.4);
    [-0.36, 0.36].forEach((ex) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(ex, 0.3, 0.1);
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.26, 6, 10), earMat);
      ear.position.y = -0.14;
      ear.rotation.z = ex < 0 ? 0.28 : -0.28;
      earPivot.add(ear);
      headGroup.add(earPivot);
      ears.push(earPivot);
    });
    // Cute collar
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.055, 8, 18),
      mountType === 'caramelo_turbo'
        ? new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x06b6d4, emissiveIntensity: 0.7 })
        : saddleMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.15, 0.02);
    headGroup.add(collar);

    if (mountType === 'caramelo_turbo') {
      // Cute racing headband / turbo lightning on forehead
      const band = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.92, 0.04, 8, 20), toyMat(0x06b6d4, 0.25));
      band.rotation.x = Math.PI / 2 - 0.18;
      band.position.set(0, 0.34, 0.12);
      const bolt = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.085, 0),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.8 })
      );
      bolt.position.set(0, 0.41, 0.45);
      headGroup.add(band, bolt);
    }
  } else if (mountType === 'gato') {
    // Pointy cat ears + whiskers
    const pinkMat = toyMat(0xf9a8d4, 0.35);
    [-0.24, 0.24].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 10), furMat);
      ear.position.set(ex, 0.48, 0.1);
      ear.rotation.z = ex < 0 ? 0.25 : -0.25;
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 8), pinkMat);
      inner.position.set(0, -0.02, 0.045);
      ear.add(inner);
      headGroup.add(ear);
      ears.push(ear);
    });
    // Whiskers
    [-1, 1].forEach((side) => {
      [-0.04, 0.04].forEach((wy) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.26, 6), darkMat);
        w.rotation.z = Math.PI / 2 + side * wy * 2;
        w.position.set(side * 0.36, 0.04 + wy, 0.48);
        headGroup.add(w);
      });
    });
  } else if (mountType === 'bode') {
    // Curved horns + goatee beard
    const hornMat = toyMat(0xd6d3d1, 0.45);
    [-0.16, 0.16].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 8), hornMat);
      horn.position.set(hx, 0.48, 0.04);
      horn.rotation.x = -0.35;
      horn.rotation.z = hx < 0 ? 0.25 : -0.25;
      headGroup.add(horn);
      ears.push(horn);
    });
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 8), furMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.18, 0.44);
    headGroup.add(beard);
  }

  bodyGroup.add(headGroup);

  // Tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, cfg.bodyScale[1] * 0.25, -cfg.bodyScale[2] * 0.92);
  if (mountType === 'gato') {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.56, 6, 10), furMat);
    tail.position.set(0, 0.22, -0.16);
    tail.rotation.x = -0.55;
    tailGroup.add(tail);
  } else if (isDog) {
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.35, 6, 10), furMat);
    tail.position.set(0, 0.16, -0.12);
    tail.rotation.x = -0.75;
    tailGroup.add(tail);
  } else {
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.46, 8), darkMat);
    tail.position.set(0, -0.18, -0.06);
    tail.rotation.x = 0.25;
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), darkMat);
    tuft.position.set(0, -0.42, -0.12);
    tailGroup.add(tail, tuft);
  }
  bodyGroup.add(tailGroup);

  // 4 Articulated Chibi Legs
  const legs: THREE.Group[] = [];
  const legOffsets: Array<[number, number]> = [
    [-cfg.bodyScale[0] * 0.55, cfg.bodyScale[2] * 0.52],
    [cfg.bodyScale[0] * 0.55, cfg.bodyScale[2] * 0.52],
    [-cfg.bodyScale[0] * 0.55, -cfg.bodyScale[2] * 0.52],
    [cfg.bodyScale[0] * 0.55, -cfg.bodyScale[2] * 0.52],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, cfg.bodyY - cfg.bodyScale[1] * 0.45, lz);
    const legMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.1, cfg.legH, 10),
      furMat
    );
    legMesh.position.y = -cfg.legH / 2;
    legMesh.castShadow = true;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 0.14, 10), hoofMat);
    hoof.position.y = -cfg.legH + 0.05;
    pivot.add(legMesh, hoof);
    root.add(pivot);
    legs.push(pivot);
  });

  root.add(bodyGroup);

  const pivots: MountPivots = {
    body: bodyGroup,
    head: headGroup,
    tail: tailGroup,
    legs,
    ears,
  };
  root.userData.mountPivots = pivots;
  root.userData.eyeGroups = eyeGroups;
  return root;
}

export function animateMount(
  mesh: THREE.Group,
  isMoving: boolean,
  isSprinting: boolean,
  dt: number,
  time: number,
  windStrength = 0,
  drunkLevel = 0
): void {
  const p = mesh.userData.mountPivots as MountPivots | undefined;
  if (!p) return;

  const speed = isSprinting ? 14 : 10;
  const amp = isSprinting ? 0.72 : 0.5;
  const lerp = Math.min(1, dt * 14);
  const drunkRatio = Math.max(0, Math.min(1, (drunkLevel - 35) / 65));

  if (isMoving) {
    const t = time * speed;
    const targets = [Math.sin(t) * amp, -Math.sin(t) * amp, -Math.sin(t) * amp, Math.sin(t) * amp];
    p.legs.forEach((leg, i) => {
      leg.rotation.x += (targets[i] - leg.rotation.x) * lerp;
    });
    p.body.rotation.x += (Math.sin(t * 2) * 0.05 - p.body.rotation.x) * lerp;
    p.head.rotation.x += (Math.sin(t) * 0.08 - p.head.rotation.x) * lerp;
    p.tail.rotation.y = Math.sin(time * 12) * (0.35 + windStrength * 0.45);
  } else {
    p.legs.forEach((leg) => {
      leg.rotation.x += (0 - leg.rotation.x) * lerp;
    });
    p.body.rotation.x += (0 - p.body.rotation.x) * lerp;
    p.head.rotation.x += (Math.sin(time * 2.2) * 0.05 - p.head.rotation.x) * lerp;
    p.tail.rotation.y = Math.sin(time * (4.5 + windStrength * 6)) * (0.28 + windStrength * 0.42);
  }

  // Dynamic Sertão wind leans mount slightly + flutters ears; drunk rider makes mount gently sway!
  const targetBodyZ =
    Math.sin(time * 3.1) * windStrength * 0.065 + Math.sin(time * 2.6) * drunkRatio * 0.14;
  p.body.rotation.z += (targetBodyZ - p.body.rotation.z) * lerp;
  if (p.ears.length > 0 && windStrength > 0.05) {
    const earFlutter = Math.sin(time * 9.5) * windStrength * 0.14;
    p.ears.forEach((ear, idx) => {
      ear.rotation.x = earFlutter * (idx % 2 === 0 ? 1 : -1);
    });
  }

  // Cute natural blinking every ~3.8 seconds
  const eyes = mesh.userData.eyeGroups as THREE.Group[] | undefined;
  if (eyes) {
    const blinkCycle = time % 3.8;
    const scaleY = blinkCycle > 3.65 ? 0.14 : 1;
    for (let i = 0; i < eyes.length; i++) {
      eyes[i].scale.y += (scaleY - eyes[i].scale.y) * Math.min(1, dt * 24);
    }
  }
}

export function createPetMesh(petType: Exclude<PetId, 'none'>): THREE.Group {
  if (petType === 'cachorrinho' || petType === 'gatinho' || petType === 'jumentinho') {
    const map: Record<'cachorrinho' | 'gatinho' | 'jumentinho', Exclude<MountId, 'none'>> = {
      cachorrinho: 'cachorro',
      gatinho: 'gato',
      jumentinho: 'jumento',
    };
    const mini = createMountMesh(map[petType]);
    mini.scale.setScalar(0.45);
    return mini;
  }

  const root = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.75),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  if (petType === 'passarinho') {
    const birdGroup = new THREE.Group();
    birdGroup.position.y = 1.05;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), toyMat(0x06b6d4, 0.25));
    body.castShadow = true;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), toyMat(0xf8fafc, 0.3));
    belly.position.set(0, -0.04, 0.11);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 8), toyMat(0xfacc15, 0.25));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.01, 0.27);
    const birdEyes = addCuteEyes(birdGroup, 0.11, 0.075, 0.22, 0.052);

    const wingL = new THREE.Group();
    wingL.position.set(-0.22, 0.02, 0);
    const wMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.18), toyMat(0x0891b2, 0.3));
    wMeshL.position.x = -0.08;
    wingL.add(wMeshL);

    const wingR = new THREE.Group();
    wingR.position.set(0.22, 0.02, 0);
    const wMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.18), toyMat(0x0891b2, 0.3));
    wMeshR.position.x = 0.08;
    wingR.add(wMeshR);

    birdGroup.add(body, belly, beak, wingL, wingR);
    root.add(birdGroup);
    root.userData.birdWings = { birdGroup, wingL, wingR };
    root.userData.eyeGroups = birdEyes;
  } else if (petType === 'calango') {
    const body = new THREE.Group();
    body.position.y = 0.22;
    const greenMat = toyMat(0x22c55e, 0.32);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.34, 8, 12), greenMat);
    torso.rotation.x = Math.PI / 2;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), greenMat);
    head.position.set(0, 0.06, 0.28);
    const calangoEyes = addCuteEyes(head, 0.09, 0.06, 0.155, 0.048);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 8), toyMat(0x16a34a, 0.35));
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, -0.02, -0.42);
    body.add(torso, head, tail);
    root.add(body);
    root.userData.calangoBody = body;
    root.userData.eyeGroups = calangoEyes;
  }

  return root;
}

export function animatePet(mesh: THREE.Group, isMoving: boolean, dt: number, time: number): void {
  if (mesh.userData.mountPivots) {
    animateMount(mesh, isMoving, false, dt, time);
    return;
  }
  const bw = mesh.userData.birdWings as
    | { birdGroup: THREE.Group; wingL: THREE.Group; wingR: THREE.Group }
    | undefined;
  if (bw) {
    bw.birdGroup.position.y = 1.05 + Math.sin(time * 5.5) * 0.14;
    const flap = Math.sin(time * (isMoving ? 18 : 11)) * 0.65;
    bw.wingL.rotation.z = flap;
    bw.wingR.rotation.z = -flap;
  }
  const calango = mesh.userData.calangoBody as THREE.Group | undefined;
  if (calango) {
    calango.rotation.y = isMoving ? Math.sin(time * 14) * 0.2 : Math.sin(time * 3) * 0.05;
    calango.position.y = 0.22 + (isMoving ? Math.abs(Math.sin(time * 14)) * 0.06 : 0);
  }
  const eyes = mesh.userData.eyeGroups as THREE.Group[] | undefined;
  if (eyes) {
    const blinkCycle = (time + 1.2) % 3.6;
    const scaleY = blinkCycle > 3.46 ? 0.15 : 1;
    for (let i = 0; i < eyes.length; i++) {
      eyes[i].scale.y += (scaleY - eyes[i].scale.y) * Math.min(1, dt * 24);
    }
  }
}
