import * as THREE from 'three';
import type { RaceRouteDef } from '../types';

export function createRaceCourseGroup(route: RaceRouteDef): THREE.Group {
  const group = new THREE.Group();

  const gateMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  const finishMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xec4899,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const boostMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  // Checkpoint Arches (last one is the Finish Arch!)
  route.checkpoints.forEach((cp, idx) => {
    const isFinish = idx === route.checkpoints.length - 1;
    const arch = new THREE.Group();
    arch.position.set(cp.x, 0, cp.z);
    arch.rotation.y = cp.rotY;
    arch.userData.checkpointIdx = idx;

    const pillarMat = isFinish ? finishMat : gateMat;
    [-3.1, 3.1].forEach((px) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.6, 10), pillarMat);
      pole.position.set(px, 2.3, 0);
      arch.add(pole);
    });

    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(6.6, isFinish ? 0.9 : 0.55, 0.35), pillarMat);
    crossbar.position.set(0, 4.5, 0);
    arch.add(crossbar);

    if (isFinish) {
      // Checkered black-and-white tiles across the finish banner!
      for (let i = -5; i <= 5; i++) {
        if (i % 2 === 0) {
          const sq = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.4), stripeMat);
          sq.position.set(i * 0.55, 4.7, 0);
          arch.add(sq);
        } else {
          const sq = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.4), stripeMat);
          sq.position.set(i * 0.55, 4.28, 0);
          arch.add(sq);
        }
      }
    }

    // Glowing floating target ring inside arch
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.12, 8, 22),
      new THREE.MeshBasicMaterial({
        color: isFinish ? 0xec4899 : 0x38bdf8,
        transparent: true,
        opacity: 0.75,
      })
    );
    ring.position.set(0, 2.2, 0);
    arch.add(ring);

    group.add(arch);
  });

  // Turbo Boost Pads on road
  route.boostPads.forEach((pad) => {
    const padGroup = new THREE.Group();
    padGroup.position.set(pad.x, 0.08, pad.z);
    padGroup.rotation.y = pad.rotY;

    const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.8), boostMat);
    plate.rotation.x = -Math.PI / 2;
    padGroup.add(plate);

    const arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 1.3, 4),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.y = 0.25;
    padGroup.add(arrow);

    group.add(padGroup);
  });

  // Obstacles (Hay Bales / Barrels to dodge!)
  route.obstacles.forEach((obs) => {
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.15, 12), hayMat);
    bale.position.set(obs.x, 0.58, obs.z);
    bale.castShadow = true;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.06, 6, 16), stripeMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.2;
    bale.add(band);
    group.add(bale);
  });

  return group;
}

export function createDeliveryBeaconGroup(x: number, z: number, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 2.1, 24),
    new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 1.1, 22, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 11;

  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.1, 1.1),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.4,
      roughness: 0.3,
    })
  );
  crate.position.y = 1.4;
  crate.userData.isSpinCrate = true;

  g.add(ring, beam, crate);
  return g;
}
