import * as THREE from 'three';

export interface CollectibleItem {
  id: string;
  kind: 'coin' | 'chest';
  x: number;
  z: number;
  coins: number;
  xp: number;
  label: string;
  mesh: THREE.Group;
  collected: boolean;
  respawnTimer: number;
}

const COIN_SPOTS: Array<{ x: number; z: number; label: string }> = [
  { x: -12, z: 0, label: 'Av. Central Oeste' },
  { x: 14, z: 0, label: 'Av. Central Leste' },
  { x: 0, z: -14, label: 'Rumo ao Café' },
  { x: 0, z: 18, label: 'Rumo à Catedral' },
  { x: -20, z: -10, label: 'Frente da Estação' },
  { x: 20, z: -10, label: 'Frente do Bar' },
  { x: -20, z: 10, label: 'Calçada do Partage' },
  { x: 20, z: 10, label: 'Entrada da Balada' },
  { x: 0, z: -58, label: 'Rodovia RN-013 (Tibau)' },
  { x: -12, z: -92, label: 'Areia de Tibau' },
  { x: 14, z: -94, label: 'Orla de Tibau' },
  { x: 60, z: -38, label: 'Estrada de Grossos' },
  { x: 80, z: -64, label: 'Salinas de Grossos' },
  { x: 66, z: 6, label: 'Rodovia BR-304 (Assú)' },
  { x: 90, z: 4, label: 'Praça de Assú' },
  { x: -64, z: 36, label: 'Estrada Passagem de Pedra' },
  { x: -78, z: 66, label: 'Pedras do Sertão' },
  { x: -66, z: -28, label: 'Estrada de Baraúna' },
];

const CHEST_SPOTS: Array<{ x: number; z: number; label: string }> = [
  { x: 24, z: -101, label: 'Baú Pirata de Tibau' },
  { x: 96, z: -82, label: 'Baú das Salinas de Grossos' },
  { x: 104, z: 2, label: 'Baú da Lagoa do Piató (Assú)' },
  { x: -94, z: 64, label: 'Baú do Sertão (Passagem de Pedra)' },
  { x: -96, z: -64, label: 'Baú do Melão (Baraúna)' },
];

function buildCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    metalness: 0.88,
    roughness: 0.16,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55,
    metalness: 0.92,
    roughness: 0.14,
  });

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 18), goldMat);
  disc.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 8, 18), rimMat);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), rimMat);
  g.add(disc, ring, star);

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.56, 20),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = -0.92;
  g.add(glowRing);
  g.userData.spinTarget = disc;
  return g;
}

function buildChestMesh(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.5,
    metalness: 0.88,
    roughness: 0.2,
  });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.65, 0.72), woodMat);
  box.position.y = 0.34;
  box.castShadow = true;

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.06, 12, 1, false, 0, Math.PI), woodMat);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.66;

  const band1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.78), goldMat);
  band1.position.y = 0.64;
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.14), goldMat);
  lock.position.set(0, 0.58, 0.38);

  // Floating diamond crown indicator above chest so players spot treasures from afar!
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), gemMat);
  crystal.position.y = 1.65;
  g.userData.crystal = crystal;

  const aura = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.05, 24),
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.6,
      side: THREE.DoubleSide,
    })
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.05;

  g.add(box, lid, band1, lock, crystal, aura);
  return g;
}

export function createWorldCollectibles(parent: THREE.Group): CollectibleItem[] {
  const items: CollectibleItem[] = [];

  COIN_SPOTS.forEach((spot, i) => {
    const mesh = buildCoinMesh();
    mesh.position.set(spot.x, 1.0, spot.z);
    parent.add(mesh);
    items.push({
      id: `coin_${i}`,
      kind: 'coin',
      x: spot.x,
      z: spot.z,
      coins: 12,
      xp: 15,
      label: spot.label,
      mesh,
      collected: false,
      respawnTimer: 0,
    });
  });

  CHEST_SPOTS.forEach((spot, i) => {
    const mesh = buildChestMesh();
    mesh.position.set(spot.x, 0.04, spot.z);
    parent.add(mesh);
    items.push({
      id: `chest_${i}`,
      kind: 'chest',
      x: spot.x,
      z: spot.z,
      coins: 45,
      xp: 45,
      label: spot.label,
      mesh,
      collected: false,
      respawnTimer: 0,
    });
  });

  return items;
}

export function animateCollectibles(
  items: CollectibleItem[],
  dt: number,
  elapsed: number
): void {
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.collected) {
      it.respawnTimer -= dt;
      if (it.respawnTimer <= 0) {
        it.collected = false;
        it.mesh.visible = true;
      }
      continue;
    }

    if (it.kind === 'coin') {
      it.mesh.rotation.y = elapsed * 2.4 + i;
      it.mesh.position.y = 1.02 + Math.sin(elapsed * 3.2 + i) * 0.16;
    } else {
      const crystal = it.mesh.userData.crystal as THREE.Mesh | undefined;
      if (crystal) {
        crystal.rotation.y = elapsed * 2.6 + i;
        crystal.position.y = 1.65 + Math.sin(elapsed * 3.0 + i) * 0.22;
      }
    }
  }
}
