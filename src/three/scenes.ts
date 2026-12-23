import * as THREE from 'three';
import { VENUES } from '../data/gameData';
import type { AmbientAnimal, Collider, DoorEntry, EnvironmentData, SeatEntry, VenueId } from '../types';
import { createMountMesh } from './animals';
import { createSignTexture } from './helpers';
import { createVaqueiroStatue } from './vaqueiroStatue';
import { createTerrainTexture, createWorldAtmosphere } from './worldAtmosphere';

// Helper to lay a straight road segment from (x1, z1) to (x2, z2) with center dashes
function addRoadSegment(
  parent: THREE.Group,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  width: number,
  color: number,
  dashed = true
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);

  const road = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.04, len),
    new THREE.MeshStandardMaterial({ color, roughness: 0.88 })
  );
  road.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2);
  road.rotation.y = angle;
  road.receiveShadow = true;
  parent.add(road);

  if (dashed) {
    const dashMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const steps = Math.floor(len / 7);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 2.8), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.rotation.z = -angle;
      dash.position.set(x1 + dx * t, 0.052, z1 + dz * t);
      parent.add(dash);
    }
  }
}

// Helper for a composite cactus (Mandacaru)
function addCactus(parent: THREE.Group, x: number, z: number, scale = 1): void {
  const mat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);

  const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 2.2, 6, 10), mat);
  trunk.position.y = 1.3;
  trunk.castShadow = true;
  g.add(trunk);

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.85, 4, 8), mat);
  armL.position.set(-0.42, 1.55, 0);
  armL.rotation.z = 0.55;
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.75, 4, 8), mat);
  armR.position.set(0.4, 1.25, 0);
  armR.rotation.z = -0.55;

  const flower = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xec4899 })
  );
  flower.position.y = 2.58;

  g.add(armL, armR, flower);
  parent.add(g);
}

// Helper for a tropical palm / carnaúba tree
function addPalmTree(parent: THREE.Group, x: number, z: number, scale = 1): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 4.6, 8), trunkMat);
  trunk.position.y = 2.3;
  trunk.rotation.z = 0.06;
  trunk.castShadow = true;
  g.add(trunk);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 5), leafMat);
    frond.position.set(Math.cos(ang) * 0.95 + 0.14, 4.5, Math.sin(ang) * 0.95);
    frond.rotation.z = -Math.PI / 2.6;
    frond.rotation.y = -ang;
    frond.castShadow = true;
    g.add(frond);
  }
  parent.add(g);
}

// Helper for a rustic colorful house in neighboring municipalities
function addTownHouse(
  parent: THREE.Group,
  colliders: Collider[],
  x: number,
  z: number,
  rotY: number,
  wallColor: number,
  roofColor: number,
  w = 6.5,
  h = 4.0,
  d = 5.5
): void {
  const house = new THREE.Group();
  house.position.set(x, 0, z);
  house.rotation.y = rotY;

  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.78 })
  );
  walls.position.y = h / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.max(w, d) * 0.76, 2.2, 4),
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.7 })
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = h + 1.05;
  roof.castShadow = true;

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 2.2, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })
  );
  door.position.set(0, 1.1, d / 2 + 0.04);

  [-1.7, 1.7].forEach((wx) => {
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 1.0, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 })
    );
    win.position.set(wx, 2.2, d / 2 + 0.04);
    house.add(win);
  });

  house.add(walls, roof, door);
  parent.add(house);
  colliders.push({ x, z, r: Math.max(w, d) * 0.56 });
}

// Helper for a highway signpost
function addRoadSign(
  parent: THREE.Group,
  x: number,
  z: number,
  rotY: number,
  label: string,
  accent: string,
  maxAnisotropy: number
): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
  [-1.4, 1.4].forEach((px) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8), poleMat);
    pole.position.set(px, 1.8, 0);
    g.add(pole);
  });

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 1.15, 0.16),
    new THREE.MeshBasicMaterial({
      map: createSignTexture(label, '#065f46', '#ffffff', accent, 512, 128, maxAnisotropy),
    })
  );
  board.position.set(0, 3.3, 0);
  g.add(board);

  parent.add(g);
}

export function buildStreetScene(scene: THREE.Scene, maxAnisotropy = 4): EnvironmentData {
  const worldGroup = new THREE.Group();
  const colliders: Collider[] = [];
  const doors: DoorEntry[] = [];
  const lamps: THREE.PointLight[] = [];
  const waterDroplets: THREE.Mesh[] = [];
  const windmills: THREE.Object3D[] = [];
  const oceanWaves: THREE.Mesh[] = [];
  const ambientAnimals: AmbientAnimal[] = [];

  // Vast warm sertão + coastal ground terrain (380x380) with procedural PBR grass texture
  const grassTex = createTerrainTexture('grass', 32, 32, maxAnisotropy);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(380, 380),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.02 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  // Living Sky & Atmosphere (drifting clouds, sun/halo, moon, stars, Sertão dust, wind ribbons, birds, night fireflies)
  const atmosphere = createWorldAtmosphere();
  worldGroup.add(atmosphere.group);

  // Outer perimeter distant hills fading naturally into horizon fog
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x3b6b46, roughness: 0.96 });
  const distantHills: Array<[number, number, number, number]> = [
    [-145, -125, 36, 12],
    [148, -128, 38, 13],
    [-150, 122, 34, 11],
    [146, 125, 40, 14],
    [0, 152, 46, 12],
    [-155, 8, 36, 10],
    [158, -18, 38, 12],
  ];
  distantHills.forEach(([hx, hz, hr, hh]) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 12), hillMat);
    hill.position.set(hx, hh / 2 - 1.5, hz);
    hill.scale.set(1.3, 1, 0.95);
    worldGroup.add(hill);
  });

  // =========================================================================
  // 1. MOSSORÓ CENTRO (MAIN AVENUES, PLAZA, CATEDRAL & 5 VENUES)
  // =========================================================================
  const asphaltTex = createTerrainTexture('asphalt', 12, 2, maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.86, metalness: 0.05 });
  const roadEW = new THREE.Mesh(new THREE.BoxGeometry(100, 0.04, 12), roadMat);
  roadEW.position.set(0, 0.02, 0);
  roadEW.receiveShadow = true;
  worldGroup.add(roadEW);

  const asphaltTexNS = createTerrainTexture('asphalt', 2, 12, maxAnisotropy);
  const roadMatNS = new THREE.MeshStandardMaterial({ map: asphaltTexNS, roughness: 0.86, metalness: 0.05 });
  const roadNS = new THREE.Mesh(new THREE.BoxGeometry(12, 0.04, 96), roadMatNS);
  roadNS.position.set(0, 0.02, 0);
  roadNS.receiveShadow = true;
  worldGroup.add(roadNS);

  // Sidewalks
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 });
  const sidewalkBlocks: Array<[number, number, number, number]> = [
    [-22, -16, 28, 18],
    [22, -16, 28, 18],
    [-22, 16, 28, 18],
    [22, 16, 28, 18],
    [0, -25, 18, 14],
    [0, 32, 22, 16],
  ];
  sidewalkBlocks.forEach(([x, z, w, d]) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), sidewalkMat);
    sw.position.set(x, 0.04, z);
    sw.receiveShadow = true;
    worldGroup.add(sw);
  });

  // Road dashes in Mossoró Centro
  const stripeMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (let i = -42; i <= 42; i += 6) {
    if (Math.abs(i) < 8) continue;
    const dash1 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.35), stripeMat);
    dash1.rotation.x = -Math.PI / 2;
    dash1.position.set(i, 0.055, 0);
    worldGroup.add(dash1);

    const dash2 = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 2.6), stripeMat);
    dash2.rotation.x = -Math.PI / 2;
    dash2.position.set(0, 0.055, i);
    worldGroup.add(dash2);
  }

  // Central Plaza (Praça do Pax)
  const plazaOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(7.6, 7.9, 0.12, 32),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 })
  );
  plazaOuter.position.set(0, 0.06, 0);
  plazaOuter.receiveShadow = true;
  worldGroup.add(plazaOuter);

  const cobbleTex = createTerrainTexture('cobble', 4, 4, maxAnisotropy);
  const plaza = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 7.0, 0.15, 32),
    new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.72 })
  );
  plaza.position.set(0, 0.075, 0);
  plaza.receiveShadow = true;
  worldGroup.add(plaza);

  // Fountain in Praça do Pax
  const fountainBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.7, 0.55, 24),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.52 })
  );
  fountainBase.position.set(0, 0.35, 0);
  fountainBase.castShadow = true;
  worldGroup.add(fountainBase);

  const fountainRim = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.16, 10, 28),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })
  );
  fountainRim.rotation.x = Math.PI / 2;
  fountainRim.position.set(0, 0.62, 0);
  worldGroup.add(fountainRim);

  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(2.15, 2.15, 0.56, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.08, metalness: 0.15, clearcoat: 0.9 })
  );
  water.position.set(0, 0.36, 0);
  worldGroup.add(water);

  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.52, 1.8, 14),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 })
  );
  spire.position.set(0, 1.1, 0);
  spire.castShadow = true;
  worldGroup.add(spire);

  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.35, 0.32, 16),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 })
  );
  bowl.position.set(0, 1.65, 0);
  worldGroup.add(bowl);

  const dropletMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 10; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), dropletMat);
    const angle = (i / 10) * Math.PI * 2;
    d.userData = { angle, phase: i * 0.35 };
    d.position.set(Math.cos(angle) * 0.6, 2.0, Math.sin(angle) * 0.6);
    worldGroup.add(d);
    waterDroplets.push(d);
  }
  colliders.push({ x: 0, z: 0, r: 2.85 });

  // Monumento do Vaqueiro em pé no Jumento (com rosto real da foto) na Praça do Pax!
  const vaqueiroStatue = createVaqueiroStatue(maxAnisotropy);
  vaqueiroStatue.position.set(4.8, 0.14, 3.8);
  vaqueiroStatue.rotation.y = -0.58;
  worldGroup.add(vaqueiroStatue);
  colliders.push({ x: 4.8, z: 3.8, r: 2.15 });

  // Catedral de Santa Luzia (Enhanced Colonial Facade with Rose Window & Steps)
  const catedral = new THREE.Group();
  catedral.position.set(0, 0, 32);
  const catBody = new THREE.Mesh(
    new THREE.BoxGeometry(12.4, 7.6, 8.4),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 })
  );
  catBody.position.y = 3.8;
  catBody.castShadow = true;
  catBody.receiveShadow = true;
  catedral.add(catBody);

  // Stepped marble entrance + triangular pediment
  const catSteps = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 0.4, 1.8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 })
  );
  catSteps.position.set(0, 0.2, -4.8);
  const catPediment = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 2.2, 3),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 })
  );
  catPediment.rotation.y = Math.PI;
  catPediment.position.set(0, 8.4, -3.5);
  catedral.add(catSteps, catPediment);

  // Stained-glass Rose Window (Rosácea)
  const roseRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.14, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 })
  );
  roseRing.position.set(0, 5.1, -4.24);
  const roseGlass = new THREE.Mesh(
    new THREE.CircleGeometry(1.06, 20),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  roseGlass.position.set(0, 5.1, -4.26);
  catedral.add(roseRing, roseGlass);

  // Arched wooden doors
  const catDoor = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 3.2, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })
  );
  catDoor.position.set(0, 1.8, -4.16);
  const catDoorArch = new THREE.Mesh(
    new THREE.CylinderGeometry(1.3, 1.3, 0.35, 16, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 })
  );
  catDoorArch.rotation.z = Math.PI / 2;
  catDoorArch.rotation.y = Math.PI / 2;
  catDoorArch.position.set(0, 3.3, -4.16);
  catedral.add(catDoor, catDoorArch);

  [-4.6, 4.6].forEach((tx) => {
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 12.6, 2.6),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.68 })
    );
    tower.position.set(tx, 6.3, -3.1);
    tower.castShadow = true;
    catedral.add(tower);

    const belfry = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 1.8, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.7 })
    );
    belfry.position.set(tx, 10.2, -4.4);
    catedral.add(belfry);

    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.85, 3.4, 4),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 })
    );
    cone.rotation.y = Math.PI / 4;
    cone.position.set(tx, 14.3, -3.1);
    catedral.add(cone);

    const crossV = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.1, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 })
    );
    crossV.position.set(tx, 16.4, -3.1);
    const crossH = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.12, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 })
    );
    crossH.position.set(tx, 16.6, -3.1);
    catedral.add(crossV, crossH);
  });

  const catSign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.2),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('Catedral de Santa Luzia', '#78350f', '#fef3c7', '#fbbf24', 512, 128, maxAnisotropy),
    })
  );
  catSign.position.set(0, 7.1, -4.28);
  catSign.rotation.y = Math.PI;
  catedral.add(catSign);
  worldGroup.add(catedral);
  colliders.push({ x: 0, z: 32, hw: 6.8, hd: 4.8 });

  // =========================================================================
  // BUILD 5 ICONIC, DETAILED ARCHITECTURAL FACADES IN MOSSORÓ CENTRO
  // =========================================================================
  const addBandeirinhasRow = (
    parent: THREE.Group,
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    count = 12
  ) => {
    const colors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xec4899, 0xf97316];
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const sag = Math.sin(t * Math.PI) * 0.65;
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.24, 0.42, 3),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide })
      );
      flag.rotation.x = Math.PI;
      flag.position.set(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t - sag, z1 + (z2 - z1) * t);
      parent.add(flag);
    }
  };

  VENUES.forEach((v) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(v.pos.x, 0, v.pos.z);
    const facingSouth = v.pos.z < 0;
    bGroup.rotation.y = facingSouth ? 0 : Math.PI;

    let bWidth = 14;
    let bHeight = 6.5;
    let bDepth = 10;

    if (v.id === 'estacao') {
      // -----------------------------------------------------------------------
      // ESTAÇÃO DAS ARTES ELIZEU VENTANIA (HISTÓRICA ESTAÇÃO FERROVIÁRIA DE MOSSORÓ!)
      // -----------------------------------------------------------------------
      bWidth = 18.5;
      bHeight = 5.8;
      bDepth = 10.2;

      const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
      const ochreMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.68 });
      const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 });
      const roofTileMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.72 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65 });
      const glassWarm = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });

      // Main long colonial station hall
      const hall = new THREE.Mesh(new THREE.BoxGeometry(bWidth, bHeight, bDepth), creamMat);
      hall.position.y = bHeight / 2;
      hall.castShadow = true;
      hall.receiveShadow = true;
      bGroup.add(hall);

      // Terracotta base plinth + upper decorative cornice molding
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(bWidth + 0.3, 0.75, bDepth + 0.3), terracottaMat);
      plinth.position.y = 0.375;
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(bWidth + 0.6, 0.45, bDepth + 0.6), terracottaMat);
      cornice.position.y = bHeight + 0.1;
      bGroup.add(plinth, cornice);

      // Pitched colonial clay-tile station roof
      const mainRoof = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 6.2, bWidth + 0.6, 4), roofTileMat);
      mainRoof.rotation.z = Math.PI / 2;
      mainRoof.rotation.x = Math.PI / 4;
      mainRoof.scale.set(0.45, 1, 1.05);
      mainRoof.position.set(0, bHeight + 1.35, 0);
      mainRoof.castShadow = true;
      bGroup.add(mainRoof);

      // Iconic Central Stepped Pediment / Frontão da Estação Ferroviária de Mossoró!
      const centralBody = new THREE.Mesh(new THREE.BoxGeometry(6.4, 8.2, 1.2), creamMat);
      centralBody.position.set(0, 4.1, bDepth / 2 + 0.15);
      centralBody.castShadow = true;
      const pedimentTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.5, 1.3), ochreMat);
      pedimentTop.position.set(0, 8.6, bDepth / 2 + 0.18);
      const pedimentArch = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 2.1, 1.35, 20, 1, false, 0, Math.PI),
        terracottaMat
      );
      pedimentArch.rotation.z = Math.PI / 2;
      pedimentArch.rotation.y = Math.PI / 2;
      pedimentArch.position.set(0, 9.2, bDepth / 2 + 0.2);
      bGroup.add(centralBody, pedimentTop, pedimentArch);

      // Iconic Vintage Railway Station Clock (Relógio da Estação!)
      const clockRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 0.25, 24),
        new THREE.MeshStandardMaterial({ color: 0x78350f, metalness: 0.4, roughness: 0.35 })
      );
      clockRim.rotation.x = Math.PI / 2;
      clockRim.position.set(0, 8.85, bDepth / 2 + 0.85);
      const clockFace = new THREE.Mesh(
        new THREE.CircleGeometry(0.82, 24),
        new THREE.MeshBasicMaterial({ color: 0xfffbeb })
      );
      clockFace.position.set(0, 8.85, bDepth / 2 + 0.99);
      const handH = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.04), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      handH.position.set(0, 9.02, bDepth / 2 + 1.02);
      const handM = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      handM.position.set(0.2, 8.85, bDepth / 2 + 1.02);
      bGroup.add(clockRim, clockFace, handH, handM);

      // Covered Railway Platform Veranda + Colonial Pillars across the front!
      const verandaRoof = new THREE.Mesh(new THREE.BoxGeometry(bWidth + 0.8, 0.26, 2.3), roofTileMat);
      verandaRoof.position.set(0, 4.15, bDepth / 2 + 1.15);
      verandaRoof.rotation.x = 0.14;
      verandaRoof.castShadow = true;
      bGroup.add(verandaRoof);

      [-8.6, -5.8, -3.2, 3.2, 5.8, 8.6].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.1, 10), creamMat);
        pillar.position.set(px, 2.05, bDepth / 2 + 2.05);
        pillar.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.5), terracottaMat);
        cap.position.set(px, 4.0, bDepth / 2 + 2.05);
        bGroup.add(pillar, cap);
      });

      // Symmetrical Colonial Arched Windows along both wings
      [-7.2, -4.5, 4.5, 7.2].forEach((wx) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.24), woodMat);
        frame.position.set(wx, 2.6, bDepth / 2 + 0.06);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.95, 0.28), glassWarm);
        pane.position.set(wx, 2.6, bDepth / 2 + 0.07);
        const arch = new THREE.Mesh(
          new THREE.CylinderGeometry(0.75, 0.75, 0.26, 14, 1, false, 0, Math.PI),
          terracottaMat
        );
        arch.rotation.z = Math.PI / 2;
        arch.rotation.y = Math.PI / 2;
        arch.position.set(wx, 3.72, bDepth / 2 + 0.06);
        bGroup.add(frame, pane, arch);
      });

      // Colorful São João Bandeirinhas strung across the station veranda!
      addBandeirinhasRow(bGroup, -8.6, 4.0, bDepth / 2 + 2.1, -3.2, 4.0, bDepth / 2 + 2.1, 9);
      addBandeirinhasRow(bGroup, 3.2, 4.0, bDepth / 2 + 2.1, 8.6, 4.0, bDepth / 2 + 2.1, 9);

      // Decorative Ferris Wheel silhouette peeking above the Estação roof (previewing the Amusement Park inside!)
      const peekWheel = new THREE.Group();
      peekWheel.position.set(-5.2, 9.6, -2.5);
      const peekRim = new THREE.Mesh(
        new THREE.TorusGeometry(3.4, 0.12, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      peekWheel.add(peekRim);
      const podCols = [0xef4444, 0x38bdf8, 0xec4899, 0x22c55e, 0xf97316, 0xa855f7];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 6.8, 0.08),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        spoke.rotation.z = a;
        const pod = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.55, 0.55),
          new THREE.MeshBasicMaterial({ color: podCols[i] })
        );
        pod.position.set(Math.cos(a) * 3.4, Math.sin(a) * 3.4, 0);
        peekWheel.add(spoke, pod);
      }
      bGroup.add(peekWheel);

      // Main Station Sign
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(10.8, 1.5),
        new THREE.MeshBasicMaterial({
          map: createSignTexture('ESTAÇÃO DAS ARTES • PARQUE', '#7c2d12', '#fef3c7', '#facc15', 640, 128, maxAnisotropy),
        })
      );
      sign.position.set(0, 6.3, bDepth / 2 + 0.85);
      bGroup.add(sign);
    } else if (v.id === 'bar') {
      // -----------------------------------------------------------------------
      // BAR DA AV. JOÃO DA ESCÓSSIA (GASTROBAR RUSTICO COM PERGOLADO & LUZINHAS)
      // -----------------------------------------------------------------------
      bWidth = 15.2;
      bHeight = 5.6;
      bDepth = 10;

      const brickMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.82 });
      const darkWood = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.65 });
      const warmWood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });
      const warmWindow = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.5,
        roughness: 0.25,
      });

      const building = new THREE.Mesh(new THREE.BoxGeometry(bWidth, bHeight, bDepth), brickMat);
      building.position.y = bHeight / 2;
      building.castShadow = true;
      building.receiveShadow = true;
      bGroup.add(building);

      // Wooden fascia & slat cladding
      const woodBand = new THREE.Mesh(new THREE.BoxGeometry(bWidth + 0.3, 1.6, bDepth + 0.3), darkWood);
      woodBand.position.y = bHeight + 0.4;
      bGroup.add(woodBand);

      // Front wooden pergola + Edison string lights (varal de luzinhas!)
      const deck = new THREE.Mesh(new THREE.BoxGeometry(bWidth, 0.18, 2.8), warmWood);
      deck.position.set(0, 0.09, bDepth / 2 + 1.4);
      bGroup.add(deck);

      [-6.8, -2.8, 2.8, 6.8].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 0.24), darkWood);
        post.position.set(px, 1.9, bDepth / 2 + 2.5);
        post.castShadow = true;
        bGroup.add(post);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(bWidth - 0.6, 0.22, 0.28), darkWood);
      beam.position.set(0, 3.8, bDepth / 2 + 2.5);
      bGroup.add(beam);

      // Glowing Edison string bulbs under pergola
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (let bx = -6.2; bx <= 6.2; bx += 1.55) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bulbMat);
        bulb.position.set(bx, 3.55, bDepth / 2 + 2.5);
        bGroup.add(bulb);
      }

      // Warm pub windows + sidewalk bistro tables
      [-5.1, 5.1].forEach((wx) => {
        const wFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.1, 0.24), darkWood);
        wFrame.position.set(wx, 2.5, bDepth / 2 + 0.08);
        const wPane = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 0.28), warmWindow);
        wPane.position.set(wx, 2.5, bDepth / 2 + 0.1);
        bGroup.add(wFrame, wPane);

        // Bistro table on wooden deck
        const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 12), warmWood);
        tTop.position.set(wx, 0.95, bDepth / 2 + 1.5);
        const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.9, 8), darkWood);
        tLeg.position.set(wx, 0.45, bDepth / 2 + 1.5);
        bGroup.add(tTop, tLeg);
      });

      // Neon Beer Mug Sign on roof corner
      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.42, 0.95, 12),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
      );
      mug.position.set(5.8, bHeight + 1.75, bDepth / 2 + 0.1);
      const foam = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      foam.scale.set(1, 0.5, 1);
      foam.position.set(5.8, bHeight + 2.28, bDepth / 2 + 0.1);
      bGroup.add(mug, foam);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(10.5, 1.45),
        new THREE.MeshBasicMaterial({
          map: createSignTexture('BAR AV. JOÃO DA ESCÓSSIA 🍻', '#1c1917', '#fef08a', '#f59e0b', 576, 128, maxAnisotropy),
        })
      );
      sign.position.set(0, bHeight + 0.45, bDepth / 2 + 0.2);
      bGroup.add(sign);
    } else if (v.id === 'partage') {
      // -----------------------------------------------------------------------
      // PARTAGE SHOPPING MOSSORÓ (FACHADA MODERNA DE VIDRO, BRISES & ONDA LED)
      // -----------------------------------------------------------------------
      bWidth = 18;
      bHeight = 8.4;
      bDepth = 10.4;

      const whiteFacade = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.12 });
      const glassWall = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.08,
        metalness: 0.25,
        clearcoat: 1.0,
      });
      const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

      const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(bWidth, bHeight, bDepth), whiteFacade);
      mainBlock.position.y = bHeight / 2;
      mainBlock.castShadow = true;
      mainBlock.receiveShadow = true;
      bGroup.add(mainBlock);

      // Expansive reflective blue-glass curtain wall front
      const curtain = new THREE.Mesh(new THREE.BoxGeometry(bWidth - 1.6, bHeight - 1.4, 0.35), glassWall);
      curtain.position.set(0, bHeight / 2 + 0.2, bDepth / 2 + 0.05);
      bGroup.add(curtain);

      // Modern vertical architectural fins (brises)
      for (let fx = -7.8; fx <= 7.8; fx += 1.95) {
        if (Math.abs(fx) < 2.2) continue;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, bHeight - 0.6, 0.8), whiteFacade);
        fin.position.set(fx, bHeight / 2, bDepth / 2 + 0.35);
        bGroup.add(fin);
      }

      // Dramatic cantilevered wave entrance canopy + cyan LED rim
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(8.2, 0.36, 2.8),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.25 })
      );
      canopy.position.set(0, 4.1, bDepth / 2 + 1.3);
      const canopyLed = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.14, 2.9), cyanGlow);
      canopyLed.position.set(0, 3.92, bDepth / 2 + 1.3);
      bGroup.add(canopy, canopyLed);

      // Rooftop glass skylight atrium dome
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(3.4, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        glassWall
      );
      dome.scale.set(1.6, 0.65, 1.0);
      dome.position.set(0, bHeight, 0);
      bGroup.add(dome);

      // Illuminated fashion vitrine strips
      [-5.8, 5.8].forEach((vx) => {
        const vit = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 2.4, 0.3),
          new THREE.MeshBasicMaterial({ color: vx < 0 ? 0xf472b6 : 0xfacc15 })
        );
        vit.position.set(vx, 1.5, bDepth / 2 + 0.22);
        bGroup.add(vit);
      });

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(11.4, 1.65),
        new THREE.MeshBasicMaterial({
          map: createSignTexture('PARTAGE SHOPPING MOSSORÓ', '#0c4a6e', '#ffffff', '#22d3ee', 640, 128, maxAnisotropy),
        })
      );
      sign.position.set(0, bHeight - 1.0, bDepth / 2 + 0.45);
      bGroup.add(sign);
    } else if (v.id === 'balada') {
      // -----------------------------------------------------------------------
      // BALADA & LOUNGE NEON MOSCOOL (FACHADA CYBER NEON, TAPETE VERMELHO & GLOBO)
      // -----------------------------------------------------------------------
      bWidth = 14.8;
      bHeight = 7.4;
      bDepth = 10;

      const darkClub = new THREE.MeshStandardMaterial({ color: 0x0f0d24, roughness: 0.32, metalness: 0.35 });
      const pinkNeon = new THREE.MeshBasicMaterial({ color: 0xec4899 });
      const cyanNeon = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

      const block = new THREE.Mesh(new THREE.BoxGeometry(bWidth, bHeight, bDepth), darkClub);
      block.position.y = bHeight / 2;
      block.castShadow = true;
      block.receiveShadow = true;
      bGroup.add(block);

      // Glowing neon portal arch frames around entrance
      const archOuter = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.14, 10, 24, Math.PI), pinkNeon);
      archOuter.position.set(0, 2.4, bDepth / 2 + 0.25);
      const archInner = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.1, 10, 24, Math.PI), cyanNeon);
      archInner.position.set(0, 2.4, bDepth / 2 + 0.25);
      bGroup.add(archOuter, archInner);

      // Equalizer neon light bars on both sides of the club facade
      const eqColors = [0xec4899, 0xa855f7, 0x22d3ee, 0xfacc15];
      [-5.6, -4.6, -3.6, 3.6, 4.6, 5.6].forEach((ex, i) => {
        const h = 1.6 + ((i * 7) % 4) * 0.75;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, h, 0.24),
          new THREE.MeshBasicMaterial({ color: eqColors[i % eqColors.length] })
        );
        bar.position.set(ex, 1.0 + h / 2, bDepth / 2 + 0.16);
        bGroup.add(bar);
      });

      // Red VIP Carpet & Golden Stanchions leading to entrance
      const carpet = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.05, 3.2),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.7 })
      );
      carpet.position.set(0, 0.06, bDepth / 2 + 1.6);
      bGroup.add(carpet);

      // Giant Rooftop Neon Disco Ball!
      const discoBall = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.45, 1),
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          metalness: 0.92,
          roughness: 0.12,
          emissive: 0xec4899,
          emissiveIntensity: 0.35,
        })
      );
      discoBall.position.set(0, bHeight + 1.65, 0);
      const ballStand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.1, 8), darkClub);
      ballStand.position.set(0, bHeight + 0.5, 0);
      bGroup.add(discoBall, ballStand);

      // Top neon trim
      const topStrip = new THREE.Mesh(new THREE.BoxGeometry(bWidth + 0.4, 0.26, bDepth + 0.4), pinkNeon);
      topStrip.position.y = bHeight + 0.14;
      bGroup.add(topStrip);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(10.8, 1.45),
        new THREE.MeshBasicMaterial({
          map: createSignTexture('BALADA NEON MOSCOOL 🪩', '#09090b', '#f472b6', '#22d3ee', 576, 128, maxAnisotropy),
        })
      );
      sign.position.set(0, bHeight - 1.1, bDepth / 2 + 0.25);
      bGroup.add(sign);
    } else {
      // -----------------------------------------------------------------------
      // CAFÉ CULTURAL DA PRAÇA (CHARMOSO SOBRADO COLONIAL COM VARANDA E FLORES)
      // -----------------------------------------------------------------------
      bWidth = 12.2;
      bHeight = 5.8;
      bDepth = 8.8;

      const mintMat = new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.72 });
      const whiteTrim = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
      const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.55 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(bWidth, bHeight, bDepth), mintMat);
      body.position.y = bHeight / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      bGroup.add(body);

      // Terracotta pitched roof
      const roof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 2.4, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.12, 1, 0.85);
      roof.position.y = bHeight + 1.18;
      roof.castShadow = true;
      bGroup.add(roof);

      // Striped café awnings + flower boxes under bay windows
      [-3.8, 3.8].forEach((wx) => {
        const winBg = new THREE.Mesh(
          new THREE.BoxGeometry(2.3, 1.9, 0.24),
          new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.32 })
        );
        winBg.position.set(wx, 2.2, bDepth / 2 + 0.08);
        const awn = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.25, 1.3), emeraldMat);
        awn.position.set(wx, 3.35, bDepth / 2 + 0.65);
        awn.rotation.x = 0.28;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.27, 1.32), whiteTrim);
        stripe.position.set(wx, 3.36, bDepth / 2 + 0.65);
        stripe.rotation.x = 0.28;

        const planter = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 0.42, 0.5),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
        );
        planter.position.set(wx, 1.0, bDepth / 2 + 0.28);
        [-0.6, 0, 0.6].forEach((fx, fi) => {
          const bloom = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 8, 8),
            new THREE.MeshBasicMaterial({ color: fi === 1 ? 0xfacc15 : 0xec4899 })
          );
          bloom.position.set(wx + fx, 1.28, bDepth / 2 + 0.3);
          bGroup.add(bloom);
        });
        bGroup.add(winBg, awn, stripe, planter);
      });

      // Giant Cute Steaming Coffee Cup Sign on Roof!
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.8, 14), whiteTrim);
      cup.position.set(4.5, bHeight + 1.1, bDepth / 2 - 0.6);
      const coffee = new THREE.Mesh(
        new THREE.CircleGeometry(0.5, 14),
        new THREE.MeshBasicMaterial({ color: 0x451a03 })
      );
      coffee.rotation.x = -Math.PI / 2;
      coffee.position.set(4.5, bHeight + 1.52, bDepth / 2 - 0.6);
      bGroup.add(cup, coffee);

      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(8.8, 1.35),
        new THREE.MeshBasicMaterial({
          map: createSignTexture('CAFÉ CULTURAL DA PRAÇA ☕', '#064e3b', '#ecfdf5', '#10b981', 512, 128, maxAnisotropy),
        })
      );
      sign.position.set(0, bHeight - 0.9, bDepth / 2 + 0.22);
      bGroup.add(sign);
    }

    // Shared Interactive Glowing Portal Door + Ground Ring for entering the venue
    const doorZ = bDepth / 2 + 0.16;
    const doorFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 3.3, 0.38),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38 })
    );
    doorFrame.position.set(0, 1.65, doorZ);
    bGroup.add(doorFrame);

    const portalGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.85),
      new THREE.MeshBasicMaterial({ color: v.color, transparent: true, opacity: 0.84 })
    );
    portalGlass.position.set(0, 1.55, doorZ + 0.22);
    bGroup.add(portalGlass);

    const floorPortal = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.65, 28),
      new THREE.MeshBasicMaterial({ color: v.color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    floorPortal.rotation.x = -Math.PI / 2;
    floorPortal.position.set(0, 0.095, bDepth / 2 + 1.65);
    bGroup.add(floorPortal);

    worldGroup.add(bGroup);
    colliders.push({ x: v.pos.x, z: v.pos.z, hw: bWidth / 2 + 0.45, hd: bDepth / 2 + 0.45 });
    doors.push({ venue: v, x: v.doorPos.x, z: v.doorPos.z, portalMesh: floorPortal });
  });

  // Trees & Lamps in Mossoró Centro
  const treePositions: Array<[number, number]> = [
    [-10, -10], [10, -10], [-10, 10], [10, 10],
    [-36, -8], [-36, 8], [36, -8], [36, 8],
    [-12, -26], [12, -26], [-12, 26], [12, 26],
  ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.92 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.84 });
  treePositions.forEach(([tx, tz], i) => {
    const scale = 0.88 + (i % 3) * 0.12;
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(scale);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.4, 2.3, 8), trunkMat);
    trunk.position.y = 1.15;
    trunk.castShadow = true;
    const crownMain = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), leafMat1);
    crownMain.position.y = 3.0;
    crownMain.castShadow = true;
    const crownSub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), leafMat2);
    crownSub.position.set(0.7, 2.55, 0.3);
    tree.add(trunk, crownMain, crownSub);
    worldGroup.add(tree);
    colliders.push({ x: tx, z: tz, r: 0.65 * scale });
  });

  const lampPositions: Array<[number, number]> = [
    [-8, -7], [8, -7], [-8, 7], [8, 7],
    [-22, -7], [22, -7], [-22, 7], [22, 7],
  ];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
  lampPositions.forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.1, 8), poleMat);
    pole.position.set(lx, 2.1, lz);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    bulb.position.set(lx, 4.3, lz);
    const pt = new THREE.PointLight(0xfde047, 0, 15);
    pt.position.set(lx, 4.1, lz);
    worldGroup.add(pole, bulb, pt);
    lamps.push(pt);
  });

  // =========================================================================
  // 2. REGIONAL HIGHWAYS & DIRT ROADS CONNECTING THE 5 MUNICIPALITIES!
  // =========================================================================
  // North paved road RN-013 -> Tibau (bypassing Café slightly via fork at z=-42)
  addRoadSegment(worldGroup, 0, -42, 0, -86, 8.5, 0x475569, true);
  addRoadSegment(worldGroup, -14, -36, 0, -44, 7.5, 0x475569, false);
  addRoadSegment(worldGroup, 14, -36, 0, -44, 7.5, 0x475569, false);
  addRoadSign(worldGroup, 7.5, -45, 0, 'TIBAU 🏖️ →', '#06b6d4', maxAnisotropy);

  // Northeast coastal road RN-012 -> Grossos (Salinas)
  addRoadSegment(worldGroup, 36, -6, 84, -74, 7.5, 0x475569, true);
  addRoadSign(worldGroup, 42, -16, -0.6, 'GROSSOS 🧂 →', '#e2e8f0', maxAnisotropy);

  // East highway BR-304 -> Assú (Vale do Assú)
  addRoadSegment(worldGroup, 44, 0, 92, 12, 8.5, 0x475569, true);
  addRoadSign(worldGroup, 48, 8, -Math.PI / 2, 'ASSÚ 🌴 →', '#10b981', maxAnisotropy);

  // Southwest Sertão dirt road -> Passagem de Pedra
  addRoadSegment(worldGroup, -44, 2, -84, 70, 7.5, 0xb45309, false);
  addRoadSign(worldGroup, -46, 16, 0.7, 'PASSAGEM DE PEDRA 🪨', '#f59e0b', maxAnisotropy);

  // Northwest rural road RN-015 -> Baraúna
  addRoadSegment(worldGroup, -44, -2, -88, -54, 7.5, 0x9a3412, false);
  addRoadSign(worldGroup, -48, -14, 2.3, 'BARAÚNA 🍈 →', '#84cc16', maxAnisotropy);

  // Roadside Cacti & Palms lining the regional roads
  const roadsideCacti: Array<[number, number]> = [
    [-55, 28], [-64, 42], [-72, 54], [-58, -18], [-68, -32],
    [56, -24], [64, -40], [58, 12], [72, 16],
  ];
  roadsideCacti.forEach(([cx, cz], i) => addCactus(worldGroup, cx, cz, 0.85 + (i % 3) * 0.2));

  // =========================================================================
  // 3. MUNICIPALITY 1: TIBAU (PRAIA — NORTH at 0, -96)
  // =========================================================================
  const tibauGroup = new THREE.Group();
  tibauGroup.position.set(0, 0, -96);

  // Golden Beach Sand with procedural wind ripples
  const sandTex = createTerrainTexture('sand', 10, 5, maxAnisotropy);
  const beachSand = new THREE.Mesh(
    new THREE.BoxGeometry(66, 0.14, 28),
    new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.9 })
  );
  beachSand.position.set(0, 0.05, 0);
  beachSand.receiveShadow = true;
  tibauGroup.add(beachSand);

  // Turquoise Ocean Water
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, roughness: 0.14, metalness: 0.1, clearcoat: 0.9 })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, 0.03, -34);
  tibauGroup.add(ocean);

  // Animated foam waves
  for (let i = 0; i < 3; i++) {
    const wave = new THREE.Mesh(
      new THREE.BoxGeometry(64, 0.06, 1.2),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.75 })
    );
    wave.position.set(0, 0.08, -14 - i * 4.5);
    wave.userData.baseZ = -14 - i * 4.5;
    wave.userData.phase = i * 1.4;
    tibauGroup.add(wave);
    oceanWaves.push(wave);
  }

  // Beach Umbrellas & Kiosks
  const umbrellaColors = [0xef4444, 0xf97316, 0xec4899, 0x3b82f6, 0x22c55e];
  [-18, -9, 9, 18].forEach((ux, idx) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 8), poleMat);
    pole.position.set(ux, 1.4, -5);
    const top = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: umbrellaColors[idx % umbrellaColors.length], roughness: 0.6 })
    );
    top.position.set(ux, 2.85, -5);
    top.castShadow = true;
    tibauGroup.add(pole, top);
  });

  // Tibau Welcome Portal Sign
  addRoadSign(tibauGroup, 0, 12, 0, 'PRAIA DE TIBAU 🏖️', '#38bdf8', maxAnisotropy);
  [-24, -14, 14, 24].forEach((px) => addPalmTree(tibauGroup, px, 4, 1.15));
  addTownHouse(worldGroup, colliders, -22, -88, 0.2, 0xbae6fd, 0x0284c7, 6.2, 3.6, 5.2);
  addTownHouse(worldGroup, colliders, 22, -88, -0.2, 0xfef08a, 0xf97316, 6.2, 3.6, 5.2);

  worldGroup.add(tibauGroup);

  // =========================================================================
  // 4. MUNICIPALITY 2: GROSSOS (SALINAS & MOINHOS — NE at 86, -76)
  // =========================================================================
  const grossosGroup = new THREE.Group();
  grossosGroup.position.set(86, 0, -76);

  // Salt Flats Plaza
  const saltBase = new THREE.Mesh(
    new THREE.CylinderGeometry(24, 25, 0.14, 24),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 })
  );
  saltBase.position.y = 0.05;
  saltBase.receiveShadow = true;
  grossosGroup.add(saltBase);

  // Gleaming White Salt Pyramids (Salinas de Grossos!)
  const saltMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.05 });
  const pyramidConfigs: Array<[number, number, number, number]> = [
    [-11, -10, 6.5, 6.8],
    [4, -13, 8.2, 8.5],
    [14, -4, 5.5, 5.8],
  ];
  pyramidConfigs.forEach(([sx, sz, sr, sh]) => {
    const pyr = new THREE.Mesh(new THREE.ConeGeometry(sr, sh, 4), saltMat);
    pyr.position.set(sx, sh / 2, sz);
    pyr.rotation.y = Math.PI / 4;
    pyr.castShadow = true;
    grossosGroup.add(pyr);
    colliders.push({ x: 86 + sx, z: -76 + sz, r: sr * 0.72 });
  });

  // Spinning Salt Windmills (Moinhos de Grossos)
  [-12, 12].forEach((wx) => {
    const mill = new THREE.Group();
    mill.position.set(wx, 0, 8);
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.9, 6.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5 })
    );
    tower.position.y = 3.4;
    tower.castShadow = true;
    mill.add(tower);

    const blades = new THREE.Group();
    blades.position.set(0, 6.5, 0.6);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 });
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.8, 0.08), bladeMat);
      b.rotation.z = (i * Math.PI) / 2;
      b.position.set(Math.sin((i * Math.PI) / 2) * 1.4, Math.cos((i * Math.PI) / 2) * 1.4, 0);
      blades.add(b);
    }
    mill.add(blades);
    windmills.push(blades);
    grossosGroup.add(mill);
    colliders.push({ x: 86 + wx, z: -76 + 8, r: 1.2 });
  });

  addRoadSign(grossosGroup, -6, 14, -0.5, 'SALINAS DE GROSSOS 🧂', '#38bdf8', maxAnisotropy);
  addTownHouse(worldGroup, colliders, 76, -86, 0.5, 0xffffff, 0x0ea5e9, 6.0, 3.8, 5.0);
  worldGroup.add(grossosGroup);

  // =========================================================================
  // 5. MUNICIPALITY 3: ASSÚ (VALE DO ASSÚ — EAST at 96, 12)
  // =========================================================================
  const assuGroup = new THREE.Group();
  assuGroup.position.set(96, 0, 12);

  // Assú Town Square
  const assuPlaza = new THREE.Mesh(
    new THREE.CylinderGeometry(18, 19, 0.14, 24),
    new THREE.MeshStandardMaterial({ color: 0xd1fae5, roughness: 0.78 })
  );
  assuPlaza.position.y = 0.05;
  assuPlaza.receiveShadow = true;
  assuGroup.add(assuPlaza);

  // Lagoa do Piató
  const lagoa = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11, 0.1, 24),
    new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.12, clearcoat: 0.9 })
  );
  lagoa.position.set(14, 0.06, -12);
  assuGroup.add(lagoa);
  colliders.push({ x: 96 + 14, z: 12 - 12, r: 9.8 });

  // Charming Assú Church (Igreja São João Batista)
  const church = new THREE.Group();
  church.position.set(10, 0, 12);
  church.rotation.y = -Math.PI / 2;
  const chBody = new THREE.Mesh(
    new THREE.BoxGeometry(9, 6.2, 7),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
  );
  chBody.position.y = 3.1;
  chBody.castShadow = true;
  const chTower = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 10.5, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.65 })
  );
  chTower.position.set(0, 5.25, -2.5);
  const chTop = new THREE.Mesh(
    new THREE.ConeGeometry(1.9, 2.6, 4),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 })
  );
  chTop.rotation.y = Math.PI / 4;
  chTop.position.set(0, 11.8, -2.5);
  church.add(chBody, chTower, chTop);
  assuGroup.add(church);
  colliders.push({ x: 106, z: 24, r: 5.0 });

  // Carnaúba Palms
  [
    [-12, -12],
    [-4, -15],
    [22, -4],
    [-10, 14],
    [4, -18],
  ].forEach(([px, pz]) => addPalmTree(assuGroup, px, pz, 1.1));

  addRoadSign(assuGroup, -14, 4, -Math.PI / 2, 'VALE DO ASSÚ 🌴', '#10b981', maxAnisotropy);
  addTownHouse(worldGroup, colliders, 90, 26, Math.PI, 0xfef3c7, 0x10b981, 6.2, 3.8, 5.0);
  worldGroup.add(assuGroup);

  // =========================================================================
  // 6. MUNICIPALITY 4: PASSAGEM DE PEDRA (SOUTHWEST at -86, 72)
  // =========================================================================
  const pedraGroup = new THREE.Group();
  pedraGroup.position.set(-86, 0, 72);

  // Warm Sertão Earth Plaza with procedural clay soil texture
  const sertaoTex = createTerrainTexture('sertao', 6, 6, maxAnisotropy);
  const sertaoGround = new THREE.Mesh(
    new THREE.CylinderGeometry(24, 25, 0.12, 24),
    new THREE.MeshStandardMaterial({ map: sertaoTex, roughness: 0.94 })
  );
  sertaoGround.position.y = 0.04;
  sertaoGround.receiveShadow = true;
  pedraGroup.add(sertaoGround);

  // Signature Granite Boulders ("Pedras")
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
  const rocks: Array<[number, number, number]> = [
    [-12, -8, 3.6],
    [-16, -3, 2.4],
    [13, 10, 4.1],
    [17, 5, 2.5],
    [-4, 15, 3.2],
  ];
  rocks.forEach(([rx, rz, rr]) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 1), rockMat);
    rock.scale.set(1.2, 0.78, 1.0);
    rock.position.set(rx, rr * 0.48, rz);
    rock.castShadow = true;
    pedraGroup.add(rock);
    colliders.push({ x: -86 + rx, z: 72 + rz, r: rr * 0.95 });
  });

  // Wooden Corral Fence (Curral dos Jumentos!)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  for (let i = -8; i <= 8; i += 4) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.5, 6), fenceMat);
    post.position.set(i, 0.75, -14);
    pedraGroup.add(post);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.14, 0.14), fenceMat);
  rail.position.set(0, 1.15, -14);
  const rail2 = rail.clone();
  rail2.position.y = 0.65;
  pedraGroup.add(rail, rail2);

  addCactus(pedraGroup, -14, 10, 1.3);
  addCactus(pedraGroup, 14, -10, 1.25);
  addCactus(pedraGroup, -2, -16, 1.15);

  addRoadSign(pedraGroup, 12, -10, 0.7, 'PASSAGEM DE PEDRA 🪨', '#f59e0b', maxAnisotropy);
  addTownHouse(worldGroup, colliders, -98, 72, Math.PI / 2, 0xfef3c7, 0xea580c, 6.2, 3.6, 5.2);
  addTownHouse(worldGroup, colliders, -86, 86, Math.PI, 0xfecdd3, 0xd97706, 6.2, 3.6, 5.2);
  worldGroup.add(pedraGroup);

  // =========================================================================
  // 7. MUNICIPALITY 5: BARAÚNA (NORTHWEST at -90, -56)
  // =========================================================================
  const baraunaGroup = new THREE.Group();
  baraunaGroup.position.set(-90, 0, -56);

  const baraunaGround = new THREE.Mesh(
    new THREE.CylinderGeometry(22, 23, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.9 })
  );
  baraunaGround.position.y = 0.04;
  baraunaGround.receiveShadow = true;
  baraunaGroup.add(baraunaGround);

  // Melon Plantation Rows (Terra do Melão!)
  const melonMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  for (let mx = -14; mx <= -2; mx += 3) {
    for (let mz = -12; mz <= -4; mz += 3) {
      const melon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), melonMat);
      melon.scale.set(1.2, 0.9, 0.9);
      melon.position.set(mx, 0.42, mz);
      melon.castShadow = true;
      baraunaGroup.add(melon);
    }
  }

  // Rustic Fruit Market Stall
  const stall = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 2.4, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })
  );
  stall.position.set(8, 1.2, -10);
  stall.castShadow = true;
  const stallRoof = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.3, 3.4),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.65 })
  );
  stallRoof.position.set(8, 2.6, -10);
  baraunaGroup.add(stall, stallRoof);
  colliders.push({ x: -82, z: -66, hw: 3.0, hd: 1.6 });

  addRoadSign(baraunaGroup, 14, 8, 2.2, 'BARAÚNA — MELÃO 🍈', '#84cc16', maxAnisotropy);
  addTownHouse(worldGroup, colliders, -102, -52, Math.PI / 2, 0xecfccb, 0x65a30d, 6.2, 3.8, 5.0);
  worldGroup.add(baraunaGroup);

  // =========================================================================
  // 8. FRIENDLY AMBIENT ANIMALS (JUMENTOS, CACHORRO CARAMELO, GATOS, BODES!)
  // =========================================================================
  const animalSpawns: Array<{ type: 'jumento' | 'cachorro' | 'gato' | 'cavalo' | 'bode'; x: number; z: number }> = [
    { type: 'jumento', x: -8, z: 12 },
    { type: 'cachorro', x: 9, z: 11 },
    { type: 'gato', x: -11, z: -12 },
    { type: 'jumento', x: -84, z: 62 },
    { type: 'bode', x: -90, z: 66 },
    { type: 'cachorro', x: 2, z: -90 },
    { type: 'cavalo', x: 92, z: 8 },
    { type: 'gato', x: 84, z: -70 },
  ];
  animalSpawns.forEach((sp) => {
    const mesh = createMountMesh(sp.type);
    mesh.position.set(sp.x, 0, sp.z);
    worldGroup.add(mesh);
    ambientAnimals.push({
      mesh,
      mountType: sp.type,
      homeX: sp.x,
      homeZ: sp.z,
      pos: new THREE.Vector3(sp.x, 0, sp.z),
      target: null,
      waitTimer: 1 + Math.random() * 3,
    });
  });

  scene.add(worldGroup);
  return {
    root: worldGroup,
    colliders,
    doors,
    lamps,
    waterDroplets,
    windmills,
    oceanWaves,
    ambientAnimals,
    vaqueiroStatue,
    atmosphere,
    bounds: { hw: 122, hd: 122 },
  };
}

export function buildInteriorScene(venueId: VenueId, scene: THREE.Scene, maxAnisotropy = 4): EnvironmentData {
  const root = new THREE.Group();
  const colliders: Collider[] = [];
  const seats: SeatEntry[] = [];
  const ledTiles: THREE.Mesh[] = [];
  const discoLights: THREE.PointLight[] = [];
  let ferrisWheel: THREE.Object3D | undefined;
  const ferrisGondolas: THREE.Object3D[] = [];
  let carousel: THREE.Object3D | undefined;
  let pirateShip: THREE.Object3D | undefined;
  let discoBall: THREE.Object3D | undefined;
  let stageStrobes: { lights: THREE.PointLight[]; beams: THREE.Mesh[]; pods: THREE.Mesh[] } | undefined;

  const isEstacao = venueId === 'estacao';
  const W = isEstacao ? 46 : 28;
  const D = isEstacao ? 40 : 26;
  const H = isEstacao ? 4.8 : 7;

  const themes: Record<VenueId, { floor: number; wall: number; accent: number; bg: number }> = {
    estacao: { floor: 0x334155, wall: 0xfef3c7, accent: 0xf97316, bg: 0x13112c },
    bar: { floor: 0x291709, wall: 0x451a03, accent: 0xeab308, bg: 0x1a0f05 },
    partage: { floor: 0xf1f5f9, wall: 0xe2e8f0, accent: 0x06b6d4, bg: 0xcbd5e1 },
    balada: { floor: 0x09090b, wall: 0x18181b, accent: 0xec4899, bg: 0x05050a },
    cafe: { floor: 0x3f2e21, wall: 0xd1fae5, accent: 0x10b981, bg: 0x1b2e26 },
  };
  const t = themes[venueId] || themes.estacao;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({
      color: t.floor,
      roughness: venueId === 'partage' ? 0.22 : 0.78,
      metalness: venueId === 'partage' ? 0.15 : 0.04,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: t.wall, roughness: 0.78 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.5), wallMat);
  backWall.position.set(0, H / 2, -D / 2);
  root.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, D), wallMat);
  leftWall.position.set(-W / 2, H / 2, 0);
  root.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, D), wallMat);
  rightWall.position.set(W / 2, H / 2, 0);
  root.add(rightWall);

  const trimMat = new THREE.MeshStandardMaterial({
    color: t.accent,
    emissive: t.accent,
    emissiveIntensity: 0.3,
  });
  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(W, 0.24, 0.68), trimMat);
  backTrim.position.set(0, H - 0.2, -D / 2);
  root.add(backTrim);

  // Exit Door
  const exitDoorPos = { x: 0, z: D / 2 - 0.8 };
  const exitFrame = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 3.4, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x0f172a })
  );
  exitFrame.position.set(0, 1.7, D / 2 - 0.2);
  root.add(exitFrame);

  const exitGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 3.0),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
  );
  exitGlow.position.set(0, 1.6, D / 2 - 0.45);
  root.add(exitGlow);

  const exitSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 0.9),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('SAÍDA PARA A RUA', '#064e3b', '#6ee7b7', '#10b981', 512, 112, maxAnisotropy),
      side: THREE.DoubleSide,
    })
  );
  exitSign.position.set(0, 3.9, D / 2 - 0.45);
  root.add(exitSign);

  const exitRing = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 1.55, 28),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide })
  );
  exitRing.rotation.x = -Math.PI / 2;
  exitRing.position.set(0, 0.04, D / 2 - 1.5);
  root.add(exitRing);

  const addTableSet = (tx: number, tz: number, chairColor = 0xf97316) => {
    const tableTop = new THREE.Mesh(
      new THREE.CylinderGeometry(1.0, 1.0, 0.12, 18),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.55 })
    );
    tableTop.position.set(tx, 0.9, tz);
    tableTop.castShadow = true;
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 0.9, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
    );
    leg.position.set(tx, 0.45, tz);
    root.add(tableTop, leg);
    colliders.push({ x: tx, z: tz, r: 1.05 });

    [
      [-1.35, 0],
      [1.35, 0],
    ].forEach(([ox, oz]) => {
      const cx = tx + ox;
      const cz = tz + oz;
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.1, 0.65),
        new THREE.MeshStandardMaterial({ color: chairColor, roughness: 0.55 })
      );
      seat.position.set(cx, 0.52, cz);
      const cLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5 })
      );
      cLeg.position.set(cx, 0.25, cz);
      root.add(seat, cLeg);
      seats.push({ x: cx, z: cz, rotY: ox < 0 ? Math.PI / 2 : -Math.PI / 2 });
    });
  };

  if (venueId === 'estacao') {
    // =========================================================================
    // ESTAÇÃO DAS ARTES ELIZEU VENTANIA + PARQUE DE DIVERSÃO COMPLETO!
    // =========================================================================
    // Cobblestone plaza walkway + railway track accent stripe
    const centerWalk = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, D - 2),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
    );
    centerWalk.rotation.x = -Math.PI / 2;
    centerWalk.position.y = 0.02;
    root.add(centerWalk);

    // Overhead colorful São João festival bandeirinhas & string lights across the whole plaza!
    const flagCols = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xec4899, 0xf97316];
    [-10, -2, 6, 13].forEach((fz) => {
      for (let i = -18; i <= 18; i += 2.2) {
        const sag = Math.cos((i / 18) * (Math.PI / 2)) * 1.1;
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.28, 0.48, 3),
          new THREE.MeshBasicMaterial({ color: flagCols[Math.abs(Math.round(i + fz)) % flagCols.length], side: THREE.DoubleSide })
        );
        flag.rotation.x = Math.PI;
        flag.position.set(i, 7.6 - sag, fz);
        root.add(flag);
      }
    });

    // 1. GRAND CONCERT STAGE ("ESTAÇÃO DAS ARTES ELIZEU VENTANIA")
    const stage = new THREE.Mesh(
      new THREE.BoxGeometry(16, 1.0, 6.8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42 })
    );
    stage.position.set(0, 0.5, -14.2);
    stage.receiveShadow = true;
    root.add(stage);

    // Stage truss columns + glowing header arch
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.3 });
    [-7.6, 7.6].forEach((tx) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), trussMat);
      col.position.set(tx, 3.6, -11.4);
      root.add(col);
    });
    const topTruss = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.55, 0.55), trussMat);
    topTruss.position.set(0, 6.7, -11.4);
    root.add(topTruss);

    // STAGE STROBE LIGHTING RIG (activates automatically when multiple dancers groove on stage!)
    const strobeLights: THREE.PointLight[] = [];
    const strobeBeams: THREE.Mesh[] = [];
    const strobePods: THREE.Mesh[] = [];
    const strobeColors = [0xffffff, 0x22d3ee, 0xec4899, 0xfacc15];
    const strobeXs = [-5.4, -1.8, 1.8, 5.4];
    strobeXs.forEach((sx, i) => {
      const podMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.34, 0.42), podMat);
      pod.position.set(sx, 6.32, -11.35);
      root.add(pod);
      strobePods.push(pod);

      const light = new THREE.PointLight(strobeColors[i % strobeColors.length], 0, 26);
      light.position.set(sx, 6.0, -12.2);
      root.add(light);
      strobeLights.push(light);

      // Sweeping volumetric light beam cone
      const beamGeo = new THREE.ConeGeometry(2.35, 7.6, 16, 1, true);
      beamGeo.translate(0, -3.8, 0);
      const beamMat = new THREE.MeshBasicMaterial({
        color: strobeColors[i % strobeColors.length],
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(sx, 6.25, -11.45);
      beam.userData.baseX = sx;
      beam.userData.phase = i * 1.45;
      root.add(beam);
      strobeBeams.push(beam);
    });
    stageStrobes = { lights: strobeLights, beams: strobeBeams, pods: strobePods };

    const stageBanner = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 2.3),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('ESTAÇÃO DAS ARTES ELIZEU VENTANIA', '#7c2d12', '#fef3c7', '#facc15', 640, 128, maxAnisotropy),
      })
    );
    stageBanner.position.set(0, 5.2, -19.5);
    root.add(stageBanner);

    [-6.5, 6.5].forEach((sx) => {
      const spk = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 3.0, 1.4),
        new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.6 })
      );
      spk.position.set(sx, 2.5, -15.4);
      root.add(spk);
      const woofer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.1, 18),
        new THREE.MeshBasicMaterial({ color: 0xf97316 })
      );
      woofer.rotation.x = Math.PI / 2;
      woofer.position.set(sx, 2.2, -14.65);
      root.add(woofer);
    });

    // 2. RODA-GIGANTE LUMINOSA (ANIMATED SPINNING FERRIS WHEEL — WEST SIDE!)
    const ferrisBase = new THREE.Group();
    ferrisBase.position.set(-14.5, 0, -1.5);
    ferrisBase.rotation.y = Math.PI / 2;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.35 });
    const wheelHubY = 7.4;
    const wheelRadius = 5.4;

    // Twin A-frame support legs
    [-1.1, 1.1].forEach((lz) => {
      [-2.4, 2.4].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 8.2, 8), steelMat);
        leg.position.set(lx * 0.5, wheelHubY / 2, lz);
        leg.rotation.z = lx < 0 ? -0.3 : 0.3;
        ferrisBase.add(leg);
      });
    });

    // Rotating wheel rotor
    const rotor = new THREE.Group();
    rotor.position.set(0, wheelHubY, 0);
    const rimGlow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const outerRim1 = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.14, 10, 32), rimGlow);
    outerRim1.position.z = -0.65;
    const outerRim2 = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.14, 10, 32), rimGlow);
    outerRim2.position.z = 0.65;
    const innerRim = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius * 0.55, 0.08, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xec4899 })
    );
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 1.9, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    hub.rotation.x = Math.PI / 2;
    rotor.add(outerRim1, outerRim2, innerRim, hub);

    const gondolaCols = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x06b6d4, 0x3b82f6, 0xa855f7, 0xec4899];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.1, wheelRadius * 2, 0.1), steelMat);
      spoke.rotation.z = ang;
      rotor.add(spoke);

      const gondolaPivot = new THREE.Group();
      gondolaPivot.position.set(Math.cos(ang) * wheelRadius, Math.sin(ang) * wheelRadius, 0);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.35, 6), steelMat);
      bar.rotation.x = Math.PI / 2;
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 1.05, 1.15),
        new THREE.MeshStandardMaterial({ color: gondolaCols[i], roughness: 0.35 })
      );
      cabin.position.y = -0.7;
      const roofCab = new THREE.Mesh(
        new THREE.ConeGeometry(0.85, 0.4, 4),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      roofCab.rotation.y = Math.PI / 4;
      roofCab.position.y = 0.05;
      gondolaPivot.add(bar, cabin, roofCab);
      rotor.add(gondolaPivot);
      ferrisGondolas.push(gondolaPivot);
    }
    ferrisBase.add(rotor);
    ferrisWheel = rotor;
    root.add(ferrisBase);
    colliders.push({ x: -14.5, z: -1.5, r: 3.4 });

    // 3. CARROSSEL ENCANTADO (ANIMATED SPINNING CAROUSEL — EAST SIDE!)
    const carouselBase = new THREE.Group();
    carouselBase.position.set(14, 0, 2.5);

    const platform = new THREE.Mesh(
      new THREE.CylinderGeometry(4.4, 4.7, 0.55, 24),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 })
    );
    platform.position.y = 0.275;
    carouselBase.add(platform);

    const carouselSpin = new THREE.Group();
    carouselSpin.position.y = 0.55;

    const centerCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.95, 4.1, 14),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.65, roughness: 0.25 })
    );
    centerCol.position.y = 2.05;
    carouselSpin.add(centerCol);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(4.7, 2.2, 16),
      new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.45 })
    );
    canopy.position.y = 5.1;
    const canopyStripe = new THREE.Mesh(
      new THREE.TorusGeometry(4.45, 0.16, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    canopyStripe.rotation.x = Math.PI / 2;
    canopyStripe.position.y = 4.05;
    const spireTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    spireTop.position.y = 6.35;
    carouselSpin.add(canopy, canopyStripe, spireTop);

    const horseCols = [0x38bdf8, 0xfacc15, 0x22c55e, 0xa855f7, 0xf97316, 0xf8fafc];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const hx = Math.cos(ang) * 3.1;
      const hz = Math.sin(ang) * 3.1;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 3.8, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 })
      );
      pole.position.set(hx, 1.9, hz);
      const horseBody = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.34, 0.72, 6, 10),
        new THREE.MeshStandardMaterial({ color: horseCols[i], roughness: 0.35 })
      );
      horseBody.rotation.z = Math.PI / 2;
      horseBody.rotation.y = -ang;
      horseBody.position.set(hx, 1.2 + (i % 2) * 0.45, hz);
      const horseHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 10, 8),
        new THREE.MeshStandardMaterial({ color: horseCols[i], roughness: 0.35 })
      );
      horseHead.position.set(
        hx - Math.sin(ang) * 0.45,
        1.55 + (i % 2) * 0.45,
        hz + Math.cos(ang) * 0.45
      );
      carouselSpin.add(pole, horseBody, horseHead);
    }
    carouselBase.add(carouselSpin);
    carousel = carouselSpin;
    root.add(carouselBase);
    colliders.push({ x: 14, z: 2.5, r: 4.7 });

    // 4. BARCA VIKING (SWINGING PIRATE SHIP RIDE — NORTHEAST!)
    const shipBase = new THREE.Group();
    shipBase.position.set(14.5, 0, -10.5);
    [-1.4, 1.4].forEach((sz) => {
      [-2.1, 2.1].forEach((sx) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8), steelMat);
        leg.position.set(sx * 0.5, 3.0, sz);
        leg.rotation.z = sx < 0 ? -0.32 : 0.32;
        shipBase.add(leg);
      });
    });
    const shipPivot = new THREE.Group();
    shipPivot.position.set(0, 5.8, 0);
    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 6), steelMat);
    armL.position.set(0, -2.1, -0.7);
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 6), steelMat);
    armR.position.set(0, -2.1, 0.7);
    const hull = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.75, 3.2, 8, 12),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.55 })
    );
    hull.rotation.z = Math.PI / 2;
    hull.position.y = -4.2;
    const shipTrim = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.25, 1.55),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    shipTrim.position.y = -3.85;
    shipPivot.add(armL, armR, hull, shipTrim);
    shipBase.add(shipPivot);
    pirateShip = shipPivot;
    root.add(shipBase);
    colliders.push({ x: 14.5, z: -10.5, r: 3.1 });

    // 5. BARRACAS DE PARQUE & COMIDAS TÍPICAS (PIPOCA, ALGODÃO-DOCE, PESCARIA, ARGOLAS!)
    const parkBooths: Array<{ x: number; z: number; label: string; col: number; roof: number }> = [
      { x: -13.5, z: 11.5, label: 'PIPOCA & ALGODÃO', col: 0xf43f5e, roof: 0xfacc15 },
      { x: -7.5, z: 13.5, label: 'PESCARIA', col: 0x06b6d4, roof: 0x3b82f6 },
      { x: 7.5, z: 13.5, label: 'JOGO DAS ARGOLAS', col: 0x22c55e, roof: 0xf97316 },
      { x: 14.5, z: 12.0, label: 'MAÇÃ DO AMOR', col: 0xec4899, roof: 0xa855f7 },
    ];
    parkBooths.forEach((b) => {
      const booth = new THREE.Group();
      booth.position.set(b.x, 0, b.z);
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 2.2, 2.2),
        new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.55 })
      );
      counter.position.y = 1.1;
      const bRoof = new THREE.Mesh(
        new THREE.ConeGeometry(2.7, 1.3, 4),
        new THREE.MeshStandardMaterial({ color: b.roof, roughness: 0.5 })
      );
      bRoof.rotation.y = Math.PI / 4;
      bRoof.position.y = 2.85;
      const bSign = new THREE.Mesh(
        new THREE.PlaneGeometry(3.1, 0.62),
        new THREE.MeshBasicMaterial({
          map: createSignTexture(b.label, '#0f172a', '#ffffff', '#facc15', 384, 96, maxAnisotropy),
          side: THREE.DoubleSide,
        })
      );
      bSign.position.set(0, 2.05, -1.14);
      bSign.rotation.y = Math.PI;
      booth.add(counter, bRoof, bSign);
      root.add(booth);
      colliders.push({ x: b.x, z: b.z, hw: 1.9, hd: 1.3 });
    });

    // Park festival lights
    const parkLights: Array<[number, number, number, number]> = [
      [0, 6.2, -11, 0xf97316],
      [-14, 7.5, -1.5, 0xfacc15],
      [14, 6.5, 2.5, 0xec4899],
      [0, 6.5, 6, 0x38bdf8],
    ];
    parkLights.forEach(([lx, ly, lz, col]) => {
      const pl = new THREE.PointLight(col, 2.0, 28);
      pl.position.set(lx, ly, lz);
      root.add(pl);
      discoLights.push(pl);
    });
  } else if (venueId === 'bar') {
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(10, 1.25, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.48 })
    );
    counter.position.set(0, 0.625, -8.5);
    root.add(counter);
    colliders.push({ x: 0, z: -8.5, hw: 5.2, hd: 1.0 });

    const barSign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 1.5),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('BAR JOÃO DA ESCÓSSIA', '#1c1917', '#fef08a', '#eab308', 512, 128, maxAnisotropy),
      })
    );
    barSign.position.set(0, 4.3, -12.6);
    root.add(barSign);

    for (let sx = -3.6; sx <= 3.6; sx += 1.8) {
      const stool = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.68, 12),
        new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 })
      );
      stool.position.set(sx, 0.34, -6.9);
      root.add(stool);
      seats.push({ x: sx, z: -6.9, rotY: Math.PI });
    }

    addTableSet(-6.5, -1, 0xd97706);
    addTableSet(6.5, -1, 0xd97706);
    addTableSet(-6.5, 5, 0xd97706);
    addTableSet(6.5, 5, 0xd97706);
  } else if (venueId === 'partage') {
    [-11.5, 11.5].forEach((sx, idx) => {
      const vitrine = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 4.2, 12),
        new THREE.MeshPhysicalMaterial({
          color: idx === 0 ? 0x38bdf8 : 0xec4899,
          transparent: true,
          opacity: 0.38,
          roughness: 0.1,
          clearcoat: 1,
        })
      );
      vitrine.position.set(sx, 2.1, -2);
      root.add(vitrine);
      colliders.push({ x: sx, z: -2, hw: 1.8, hd: 6.2 });
    });

    [-3, 3].forEach((lz) => {
      const sofa = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.85, 1.4),
        new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.65 })
      );
      sofa.position.set(0, 0.42, lz);
      root.add(sofa);
      colliders.push({ x: 0, z: lz, hw: 2.2, hd: 0.8 });
      seats.push({ x: -1, z: lz + 1.1, rotY: Math.PI });
      seats.push({ x: 1, z: lz + 1.1, rotY: Math.PI });
    });

    const shopSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.3),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('LOJA DE ROUPINHAS — PARTAGE', '#0e7490', '#ffffff', '#22d3ee', 512, 128, maxAnisotropy),
      })
    );
    shopSign.position.set(0, 4.2, -12.6);
    root.add(shopSign);
  } else if (venueId === 'balada') {
    const colors = [0xec4899, 0x8b5cf6, 0x06b6d4, 0x22c55e, 0xeab308];
    for (let gx = -6; gx <= 6; gx += 2) {
      for (let gz = -4; gz <= 4; gz += 2) {
        const tile = new THREE.Mesh(
          new THREE.PlaneGeometry(1.85, 1.85),
          new THREE.MeshBasicMaterial({ color: colors[Math.abs(gx + gz) % colors.length] })
        );
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(gx, 0.03, gz);
        root.add(tile);
        ledTiles.push(tile);
      }
    }

    const dj = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 1.4, 1.8),
      new THREE.MeshStandardMaterial({
        color: 0x1e1b4b,
        emissive: 0xec4899,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      })
    );
    dj.position.set(0, 0.7, -9.2);
    root.add(dj);
    colliders.push({ x: 0, z: -9.2, hw: 2.9, hd: 1.0 });

    const ball = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 1),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.92, roughness: 0.1 })
    );
    ball.position.set(0, 5.6, 0);
    root.add(ball);
    discoBall = ball;

    const djSign = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 1.4),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('BALADA NEON MOSCOOL', '#09090b', '#f472b6', '#22d3ee', 512, 128, maxAnisotropy),
      })
    );
    djSign.position.set(0, 4.5, -12.6);
    root.add(djSign);

    [0xec4899, 0x06b6d4, 0xa855f7].forEach((c, i) => {
      const pl = new THREE.PointLight(c, 1.8, 22);
      pl.position.set((i - 1) * 6, 5.5, -2);
      root.add(pl);
      discoLights.push(pl);
    });
  } else if (venueId === 'cafe') {
    [-7, 7].forEach((bx) => {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(4.5, 3.8, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 })
      );
      shelf.position.set(bx, 1.9, -11.8);
      root.add(shelf);
      colliders.push({ x: bx, z: -11.8, hw: 2.4, hd: 0.6 });
    });

    const cafeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 1.3),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('CAFÉ CULTURAL DA PRAÇA', '#064e3b', '#d1fae5', '#10b981', 512, 128, maxAnisotropy),
      })
    );
    cafeSign.position.set(0, 4.3, -12.6);
    root.add(cafeSign);

    addTableSet(-5, -2, 0x10b981);
    addTableSet(5, -2, 0x10b981);
    addTableSet(0, 3.5, 0x10b981);
  }

  scene.add(root);
  return {
    root,
    colliders,
    exitDoorPos,
    seats,
    ledTiles,
    discoLights,
    ferrisWheel,
    ferrisGondolas,
    carousel,
    pirateShip,
    discoBall,
    stageStrobes,
    bgColor: t.bg,
    fogColor: t.bg,
    fogDensity: isEstacao ? 0.004 : 0.008,
    bounds: { hw: W / 2 - 1, hd: D / 2 - 1 },
  };
}
