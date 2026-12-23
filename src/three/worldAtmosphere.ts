import * as THREE from 'three';
import type { WeatherId } from '../types';

export interface WindState {
  x: number;
  z: number;
  strength: number; // 0.2 to 1.0
  gust: number; // 0 to 1 surge factor
  angle: number;
}

export interface WorldAtmosphereRig {
  group: THREE.Group;
  clouds: THREE.Group[];
  birds: THREE.Group[];
  sunMesh: THREE.Mesh;
  sunHalo: THREE.Mesh;
  moonMesh: THREE.Mesh;
  stars: THREE.Points;
  fireflies: THREE.Points;
  fireflyBase: Float32Array;
  dustParticles: THREE.Points;
  dustLocalOffsets: Float32Array;
  windRibbons: THREE.Mesh[];
}

/**
 * Computes smoothly varying Sertão wind direction and dynamic gusts
 * that push dust motes, clouds, windmills, avatars, and animal mounts.
 */
export function computeDynamicWind(elapsed: number): WindState {
  const angle = 0.42 + Math.sin(elapsed * 0.11) * 0.65 + Math.cos(elapsed * 0.047) * 0.35;
  // Periodic warm sertão wind gusts every ~14-18s
  const gustWave = Math.max(0, Math.sin(elapsed * 0.38) * Math.sin(elapsed * 0.19 + 0.8));
  const gust = Math.pow(gustWave, 1.8);
  const strength = 0.26 + gust * 0.74;
  return {
    x: Math.cos(angle) * strength,
    z: Math.sin(angle) * strength,
    strength,
    gust,
    angle,
  };
}

/**
 * Generates seamless procedural PBR ground textures (CanvasTexture, sRGB, RepeatWrapping)
 * so outdoor terrain, roads, cobblestone plazas, and beaches look rich and tactile.
 */
export function createTerrainTexture(
  kind: 'grass' | 'asphalt' | 'cobble' | 'sand' | 'sertao',
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    if (kind === 'grass') {
      ctx.fillStyle = '#4c8656';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 1800; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 1 + Math.random() * 3.2;
        ctx.fillStyle =
          i % 3 === 0
            ? 'rgba(34, 110, 52, 0.28)'
            : i % 3 === 1
            ? 'rgba(132, 204, 22, 0.16)'
            : 'rgba(180, 145, 70, 0.14)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle organic tufts
      ctx.strokeStyle = 'rgba(22, 101, 52, 0.22)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 120; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 6, y - 5);
        ctx.stroke();
      }
    } else if (kind === 'asphalt') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 2400; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const v = 42 + Math.floor(Math.random() * 42);
        ctx.fillStyle = `rgba(${v}, ${v + 8}, ${v + 18}, 0.35)`;
        ctx.fillRect(x, y, 2, 2);
      }
    } else if (kind === 'cobble') {
      // Iconic Brazilian Portuguese stone mosaic (Calçadão / Praça do Pax)
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, size, size);
      const step = 32;
      for (let gx = 0; gx < size; gx += step) {
        for (let gy = 0; gy < size; gy += step) {
          const checker = ((gx / step) + (gy / step)) % 2 === 0;
          ctx.fillStyle = checker ? '#e2e8f0' : '#d6dee8';
          ctx.fillRect(gx + 2, gy + 2, step - 4, step - 4);
          ctx.strokeStyle = 'rgba(100, 116, 139, 0.28)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(gx + 2, gy + 2, step - 4, step - 4);
        }
      }
    } else if (kind === 'sand') {
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(0, 0, size, size);
      // Soft wind ripples
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.14)';
      ctx.lineWidth = 4;
      for (let y = 12; y < size; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.33, y - 8, size * 0.66, y + 8, size, y);
        ctx.stroke();
      }
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(180,83,9,0.12)';
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
    } else {
      // Warm Sertão clay soil
      ctx.fillStyle = '#c9741f';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 1500; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(120, 53, 15, 0.22)' : 'rgba(251, 191, 36, 0.16)';
        ctx.beginPath();
        ctx.arc(Math.random() * size, Math.random() * size, 1 + Math.random() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

/**
 * Builds the living outdoor atmosphere: drifting 3D fluffy clouds, glowing sun + crescent moon,
 * twinkling starfield dome, soaring Asa-Branca birds, and golden night fireflies.
 */
export function createWorldAtmosphere(): WorldAtmosphereRig {
  const group = new THREE.Group();

  // 1. Glowing Celestial Sun & Halo
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(7.2, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false })
  );
  sunMesh.position.set(85, 78, -95);

  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(11.5, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      fog: false,
    })
  );
  sunHalo.position.copy(sunMesh.position);
  group.add(sunMesh, sunHalo);

  // 2. Luminous Moon (visible at night)
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5.6, 18, 16),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, fog: false })
  );
  moonMesh.position.set(-80, 74, -95);
  moonMesh.visible = false;
  group.add(moonMesh);

  // 3. Twinkling Starfield Dome (visible at sunset/night)
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42 + 0.08;
    const r = 175;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r + 14;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 1.5,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // 4. Drifting Multi-Puff 3D Fluffy Clouds
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0,
    transparent: true,
    opacity: 0.92,
  });

  for (let i = 0; i < 14; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.8 + (p % 2) * 1.4, 10, 8), cloudMat);
      puff.position.set((p - (puffs - 1) / 2) * 3.1, (p % 2) * 0.9, (p % 3 - 1) * 1.1);
      puff.scale.set(1.25, 0.72, 0.95);
      cloud.add(puff);
    }
    const cx = (Math.random() - 0.5) * 240;
    const cy = 28 + Math.random() * 18;
    const cz = (Math.random() - 0.5) * 240;
    cloud.position.set(cx, cy, cz);
    cloud.scale.setScalar(0.85 + Math.random() * 0.75);
    cloud.userData = { speed: 1.1 + Math.random() * 1.6, baseY: cy, phase: Math.random() * 6 };
    group.add(cloud);
    clouds.push(cloud);
  }

  // 5. Soaring Northeastern Birds (Asa-Branca flock gliding high above Mossoró!)
  const birds: THREE.Group[] = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const bird = new THREE.Group();
    const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.32), birdMat);
    wingL.rotation.x = -Math.PI / 2;
    wingL.position.x = -0.45;
    const wingR = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.32), birdMat);
    wingR.rotation.x = -Math.PI / 2;
    wingR.position.x = 0.45;
    bird.add(wingL, wingR);
    bird.userData = {
      wingL,
      wingR,
      radius: 26 + (i % 4) * 18,
      height: 15 + (i % 3) * 4.5,
      speed: 0.16 + (i % 3) * 0.05,
      phase: (i / 8) * Math.PI * 2,
      centerX: i < 4 ? 0 : i < 6 ? 0 : -40,
      centerZ: i < 4 ? 0 : i < 6 ? -85 : 35,
    };
    group.add(bird);
    birds.push(bird);
  }

  // 6. Magical Golden Night Fireflies (Vagalumes) around Mossoró Centro & roads
  const fireflyCount = 85;
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflyBase = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const fx = (Math.random() - 0.5) * 160;
    const fy = 0.9 + Math.random() * 4.5;
    const fz = (Math.random() - 0.5) * 160;
    fireflyPos[i * 3] = fx;
    fireflyPos[i * 3 + 1] = fy;
    fireflyPos[i * 3 + 2] = fz;
    fireflyBase[i * 3] = fx;
    fireflyBase[i * 3 + 1] = fy;
    fireflyBase[i * 3 + 2] = fz;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPos, 3));
  const ffMat = new THREE.PointsMaterial({
    color: 0xfef08a,
    size: 0.42,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  group.add(fireflies);

  // 7. Airborne Sertão Dust Particles (Poeira do Sertão carried by dynamic wind around player!)
  const dustCount = 220;
  const dustPos = new Float32Array(dustCount * 3);
  const dustLocalOffsets = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const dx = (Math.random() - 0.5) * 68;
    const dy = 0.25 + Math.random() * 6.5;
    const dz = (Math.random() - 0.5) * 68;
    dustPos[i * 3] = dx;
    dustPos[i * 3 + 1] = dy;
    dustPos[i * 3 + 2] = dz;
    dustLocalOffsets[i * 3] = dx;
    dustLocalOffsets[i * 3 + 1] = dy;
    dustLocalOffsets[i * 3 + 2] = dz;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xe6b078,
    size: 0.32,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const dustParticles = new THREE.Points(dustGeo, dustMat);
  group.add(dustParticles);

  // 8. Subtle Wind Gust Ribbons sweeping across the Sertão during strong gusts
  const windRibbons: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xfde6c4,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(3.8 + (i % 3) * 1.4, 0.14), rMat);
    ribbon.userData = {
      ox: (Math.random() - 0.5) * 44,
      oy: 0.85 + Math.random() * 4.2,
      oz: (Math.random() - 0.5) * 44,
      speed: 7 + Math.random() * 6,
      phase: Math.random() * 6.28,
    };
    group.add(ribbon);
    windRibbons.push(ribbon);
  }

  return {
    group,
    clouds,
    birds,
    sunMesh,
    sunHalo,
    moonMesh,
    stars,
    fireflies,
    fireflyBase,
    dustParticles,
    dustLocalOffsets,
    windRibbons,
  };
}

export function syncAtmosphereWeather(rig: WorldAtmosphereRig, weather: WeatherId): void {
  const starMat = rig.stars.material as THREE.PointsMaterial;
  const ffMat = rig.fireflies.material as THREE.PointsMaterial;
  const haloMat = rig.sunHalo.material as THREE.MeshBasicMaterial;
  const sunMat = rig.sunMesh.material as THREE.MeshBasicMaterial;

  if (weather === 'sun') {
    rig.sunMesh.visible = true;
    rig.sunHalo.visible = true;
    rig.sunMesh.position.set(85, 78, -95);
    rig.sunHalo.position.copy(rig.sunMesh.position);
    sunMat.color.setHex(0xfffbeb);
    haloMat.color.setHex(0xfde047);
    haloMat.opacity = 0.24;
    rig.moonMesh.visible = false;
    starMat.opacity = 0;
    ffMat.opacity = 0;
    rig.clouds.forEach((c) => {
      c.children.forEach((p) => {
        ((p as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(0xffffff);
      });
    });
  } else if (weather === 'sunset') {
    rig.sunMesh.visible = true;
    rig.sunHalo.visible = true;
    rig.sunMesh.position.set(-92, 34, -85);
    rig.sunHalo.position.copy(rig.sunMesh.position);
    sunMat.color.setHex(0xffedd5);
    haloMat.color.setHex(0xf97316);
    haloMat.opacity = 0.38;
    rig.moonMesh.visible = false;
    starMat.opacity = 0.35;
    ffMat.opacity = 0.55;
    rig.clouds.forEach((c) => {
      c.children.forEach((p) => {
        ((p as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(0xfdba74);
      });
    });
  } else {
    rig.sunMesh.visible = false;
    rig.sunHalo.visible = false;
    rig.moonMesh.visible = true;
    starMat.opacity = 0.92;
    ffMat.opacity = 0.9;
    rig.clouds.forEach((c) => {
      c.children.forEach((p) => {
        ((p as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(0x334155);
      });
    });
  }
}

export function animateWorldAtmosphere(
  rig: WorldAtmosphereRig,
  dt: number,
  elapsed: number,
  focusPos?: THREE.Vector3
): WindState {
  const wind = computeDynamicWind(elapsed);

  // Drift fluffy clouds along the dynamic wind vector
  for (let i = 0; i < rig.clouds.length; i++) {
    const c = rig.clouds[i];
    const ud = c.userData as { speed: number; baseY: number; phase: number };
    c.position.x += (ud.speed + wind.x * 4.5) * dt;
    c.position.z += wind.z * 2.4 * dt;
    if (c.position.x > 135) c.position.x = -135;
    if (c.position.x < -135) c.position.x = 135;
    if (c.position.z > 135) c.position.z = -135;
    if (c.position.z < -135) c.position.z = 135;
    c.position.y = ud.baseY + Math.sin(elapsed * 0.4 + ud.phase) * 0.6;
  }

  // Soaring birds flapping lazily in wide circles
  for (let i = 0; i < rig.birds.length; i++) {
    const b = rig.birds[i];
    const ud = b.userData as {
      wingL: THREE.Mesh;
      wingR: THREE.Mesh;
      radius: number;
      height: number;
      speed: number;
      phase: number;
      centerX: number;
      centerZ: number;
    };
    const ang = elapsed * ud.speed + ud.phase;
    const nx = ud.centerX + Math.cos(ang) * ud.radius;
    const nz = ud.centerZ + Math.sin(ang) * ud.radius;
    b.position.set(nx, ud.height + Math.sin(elapsed * 1.4 + ud.phase) * 0.8, nz);
    b.rotation.y = -ang;
    const flap = Math.sin(elapsed * 7.5 + ud.phase * 3) * 0.48;
    ud.wingL.rotation.z = flap;
    ud.wingR.rotation.z = -flap;
  }

  // Twinkling stars subtle rotation
  rig.stars.rotation.y = elapsed * 0.008;

  // Dancing golden fireflies when visible
  const ffMat = rig.fireflies.material as THREE.PointsMaterial;
  if (ffMat.opacity > 0.05) {
    const posAttr = rig.fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const base = rig.fireflyBase;
    for (let i = 0; i < posAttr.count; i++) {
      const idx = i * 3;
      arr[idx] = base[idx] + Math.sin(elapsed * 1.2 + i) * 1.8;
      arr[idx + 1] = base[idx + 1] + Math.sin(elapsed * 2.1 + i * 1.7) * 0.7;
      arr[idx + 2] = base[idx + 2] + Math.cos(elapsed * 1.1 + i * 0.9) * 1.8;
    }
    posAttr.needsUpdate = true;
  }

  // Sertão Dust Particles swirling in a 68x68m volume centered on the player!
  const fx = focusPos ? focusPos.x : 0;
  const fz = focusPos ? focusPos.z : 0;
  const dustAttr = rig.dustParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
  const dArr = dustAttr.array as Float32Array;
  const dLoc = rig.dustLocalOffsets;
  const dMat = rig.dustParticles.material as THREE.PointsMaterial;
  dMat.opacity = 0.28 + wind.strength * 0.45;
  dMat.size = 0.24 + wind.gust * 0.22;

  const windMoveX = wind.x * (5.5 + wind.gust * 10.5) * dt;
  const windMoveZ = wind.z * (5.5 + wind.gust * 10.5) * dt;
  for (let i = 0; i < dustAttr.count; i++) {
    const idx = i * 3;
    let lx = dLoc[idx] + windMoveX;
    let ly = dLoc[idx + 1] + Math.sin(elapsed * 1.9 + i * 0.7) * (0.25 + wind.gust * 0.7) * dt;
    let lz = dLoc[idx + 2] + windMoveZ;
    if (lx > 34) lx -= 68;
    if (lx < -34) lx += 68;
    if (lz > 34) lz -= 68;
    if (lz < -34) lz += 68;
    if (ly > 7.2) ly = 0.3;
    if (ly < 0.2) ly = 6.2;
    dLoc[idx] = lx;
    dLoc[idx + 1] = ly;
    dLoc[idx + 2] = lz;
    dArr[idx] = fx + lx;
    dArr[idx + 1] = ly;
    dArr[idx + 2] = fz + lz;
  }
  dustAttr.needsUpdate = true;

  // Dynamic Wind Gust Ribbons sweeping through the air
  for (let i = 0; i < rig.windRibbons.length; i++) {
    const rb = rig.windRibbons[i];
    const ud = rb.userData as { ox: number; oy: number; oz: number; speed: number; phase: number };
    const sp = ud.speed * (0.5 + wind.strength * 1.4);
    ud.ox += Math.cos(wind.angle) * sp * dt;
    ud.oz += Math.sin(wind.angle) * sp * dt;
    if (ud.ox > 24) ud.ox -= 48;
    if (ud.ox < -24) ud.ox += 48;
    if (ud.oz > 24) ud.oz -= 48;
    if (ud.oz < -24) ud.oz += 48;
    rb.position.set(
      fx + ud.ox,
      ud.oy + Math.sin(elapsed * 3.2 + ud.phase) * 0.25,
      fz + ud.oz
    );
    rb.rotation.y = -wind.angle;
    const mat = rb.material as THREE.MeshBasicMaterial;
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.5 + ud.phase);
    mat.opacity = Math.max(0, (wind.strength - 0.28) * 0.34 * pulse);
  }

  return wind;
}
