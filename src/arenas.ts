import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ArenaId } from './types';

export interface ArenaMetadata {
  id: ArenaId;
  name: string;
  desc: string;
  skyColor: number;
  fogColor: number;
  fallY: number;
  lavaY?: number;
}

export const ARENAS: ArenaMetadata[] = [
  {
    id: 'space',
    name: 'La Estación Espacial de Espuma',
    desc: 'Plataforma flotante, baja gravedad parcial, compuertas láser y caída al espacio.',
    skyColor: 0x161b3a,
    fogColor: 0x1e2550,
    fallY: -9,
  },
  {
    id: 'dojo',
    name: 'El Dojo Flotante del Bambú',
    desc: 'Templos de madera sobre estanque gigante, puentes colgantes y trampolines de aire.',
    skyColor: 0x7dd3fc,
    fogColor: 0xbae6fd,
    fallY: -7.5,
  },
  {
    id: 'blocks',
    name: 'El Castillo de Bloques Gigantes',
    desc: 'Habitación infantil colosal con rampas, torres escalables y ventiladores gigantes.',
    skyColor: 0x93c5fd,
    fogColor: 0xbfdbfe,
    fallY: -10,
  },
  {
    id: 'volcano',
    name: 'La Arena Volcánica de Juguete',
    desc: 'Islas de roca conectadas por pasarelas móviles sobre lava de goma brillante.',
    skyColor: 0x3b1837,
    fogColor: 0x5c2345,
    fallY: -4.2,
    lavaY: -2.2,
  },
];

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  isMoving?: boolean;
  mesh?: THREE.Object3D;
  baseX?: number;
  baseZ?: number;
  moveAxis?: 'x' | 'z';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  velX?: number;
  velZ?: number;
}

export interface HazardZone {
  type: 'low_gravity' | 'trampoline' | 'fan' | 'laser_gate';
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  boostY?: number;
  mesh?: THREE.Object3D;
  active?: boolean;
  phase?: number;
}

export interface DestructibleCrate {
  id: number;
  mesh: THREE.Object3D;
  x: number;
  y: number;
  z: number;
  hp: number;
  alive: boolean;
  respawnTimer: number;
}

export interface BuiltArena {
  meta: ArenaMetadata;
  group: THREE.Group;
  colliders: ColliderBox[];
  hazards: HazardZone[];
  spawnPoints: THREE.Vector3[];
  weaponSpawnPoints: THREE.Vector3[];
  crates: DestructibleCrate[];
  update: (dt: number, elapsed: number) => void;
}

const texLoader = new THREE.TextureLoader();
const texCache = new Map<string, THREE.Texture>();
let cachedCrateModel: THREE.Group | null = null;

const ARENA_TEXTURE_SPECS: [string, number, number][] = [
  ['assets/textures/space_floor.png', 6, 6],
  ['assets/textures/bamboo_wood.png', 5, 5],
  ['assets/textures/toy_blocks.png', 6, 6],
  ['assets/textures/volcano_rock.png', 4, 4],
];

export async function preloadArenaAssets(): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  if (!cachedCrateModel) {
    tasks.push(
      new GLTFLoader()
        .loadAsync('assets/models/crate.glb')
        .then((gltf) => {
          cachedCrateModel = gltf.scene;
        })
        .catch(() => {
          cachedCrateModel = null;
        })
    );
  }
  for (const [path, rx, ry] of ARENA_TEXTURE_SPECS) {
    const key = `${path}:${rx}:${ry}`;
    if (!texCache.has(key)) {
      tasks.push(
        texLoader
          .loadAsync(path)
          .then((tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(rx, ry);
            texCache.set(key, tex);
          })
          .catch(() => {})
      );
    }
  }
  await Promise.all(tasks);
}

function loadRepeatTexture(path: string, repeatX: number, repeatY: number): THREE.Texture {
  const key = `${path}:${repeatX}:${repeatY}`;
  const existing = texCache.get(key);
  if (existing) return existing;
  const tex = texLoader.load(path);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  texCache.set(key, tex);
  return tex;
}

export function buildArena(id: ArenaId): BuiltArena {
  const meta = ARENAS.find((a) => a.id === id) ?? ARENAS[0];
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const hazards: HazardZone[] = [];
  const spawnPoints: THREE.Vector3[] = [];
  const weaponSpawnPoints: THREE.Vector3[] = [];
  const crates: DestructibleCrate[] = [];
  const animatedObjects: ((dt: number, elapsed: number) => void)[] = [];

  const addPlatform = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    moving?: { axis: 'x' | 'z'; amp: number; speed: number; phase: number }
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const col: ColliderBox = {
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      mesh,
    };
    if (moving) {
      col.isMoving = true;
      col.baseX = x;
      col.baseZ = z;
      col.moveAxis = moving.axis;
      col.moveAmp = moving.amp;
      col.moveSpeed = moving.speed;
      col.movePhase = moving.phase;
      col.velX = 0;
      col.velZ = 0;
    }
    colliders.push(col);
    return mesh;
  };

  let crateId = 1;
  const addCrate = (x: number, y: number, z: number) => {
    let mesh: THREE.Object3D;
    if (cachedCrateModel) {
      mesh = cachedCrateModel.clone(true);
      mesh.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
    } else {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.1, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xc8843c, roughness: 0.65 })
      );
      m.position.y = 0.55;
      m.castShadow = true;
      mesh = new THREE.Group();
      mesh.add(m);
    }
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(1.15);
    group.add(mesh);
    crates.push({ id: crateId++, mesh, x, y, z, hp: 35, alive: true, respawnTimer: 0 });
  };

  if (id === 'space') {
    const floorMat = new THREE.MeshStandardMaterial({
      map: loadRepeatTexture('assets/textures/space_floor.png', 6, 6),
      roughness: 0.42,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, emissive: 0x075985 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });

    // Central foam station deck
    addPlatform(0, -0.5, 0, 26, 1.0, 26, floorMat);
    // 4 floating side pads
    addPlatform(0, 0.3, -18, 10, 0.8, 8, floorMat);
    addPlatform(0, 0.3, 18, 10, 0.8, 8, floorMat);
    addPlatform(-18, 1.0, 0, 8, 0.8, 10, floorMat);
    addPlatform(18, 1.0, 0, 8, 0.8, 10, floorMat);
    // Connecting narrow bridges
    addPlatform(0, -0.1, -13.5, 4.5, 0.5, 3, trimMat);
    addPlatform(0, -0.1, 13.5, 4.5, 0.5, 3, trimMat);
    addPlatform(-13.5, 0.3, 0, 3, 0.5, 4.5, trimMat);
    addPlatform(13.5, 0.3, 0, 3, 0.5, 4.5, trimMat);
    // Foam cover blocks
    addPlatform(-6, 0.75, -6, 3.0, 1.5, 1.2, wallMat);
    addPlatform(6, 0.75, 6, 3.0, 1.5, 1.2, wallMat);
    addPlatform(6, 0.75, -6, 1.2, 1.5, 3.0, wallMat);
    addPlatform(-6, 0.75, 6, 1.2, 1.5, 3.0, wallMat);

    // Partial Low-Gravity Center Ring
    const lowGravPad = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.5, 0.12, 24),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 0.7,
        transparent: true,
        opacity: 0.75,
      })
    );
    lowGravPad.position.set(0, 0.08, 0);
    group.add(lowGravPad);
    hazards.push({ type: 'low_gravity', x: 0, y: 0, z: 0, radius: 5.8, height: 10 });

    // Pulsing Laser Gates on North & South bridges
    for (const [idx, zPos] of [-13.5, 13.5].entries()) {
      const gateGroup = new THREE.Group();
      gateGroup.position.set(0, 0.15, zPos);
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 });
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.45), pillarMat);
      pL.position.set(-2.2, 1.6, 0);
      const pR = pL.clone();
      pR.position.x = 2.2;
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 2.2, 0.25),
        new THREE.MeshStandardMaterial({
          color: 0xff2a55,
          emissive: 0xff1144,
          emissiveIntensity: 1.5,
          transparent: true,
          opacity: 0.78,
        })
      );
      beam.position.set(0, 1.4, 0);
      gateGroup.add(pL, pR, beam);
      group.add(gateGroup);
      hazards.push({
        type: 'laser_gate',
        x: 0,
        y: 1.4,
        z: zPos,
        radius: 2.0,
        height: 2.5,
        mesh: beam,
        active: true,
        phase: idx * Math.PI,
      });
    }

    // Colorful cartoon planets in the space sky
    const planet1 = new THREE.Mesh(
      new THREE.SphereGeometry(8, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xff7b54, roughness: 0.5 })
    );
    planet1.position.set(-48, 26, -55);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(12, 1.2, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.4 })
    );
    ring.rotation.x = Math.PI * 0.38;
    planet1.add(ring);
    group.add(planet1);

    const planet2 = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 })
    );
    planet2.position.set(52, 20, -40);
    group.add(planet2);

    spawnPoints.push(
      new THREE.Vector3(0, 1.2, -9.5),
      new THREE.Vector3(0, 1.2, 9.5),
      new THREE.Vector3(-9.5, 1.2, 0),
      new THREE.Vector3(9.5, 1.2, 0),
      new THREE.Vector3(0, 1.8, -18),
      new THREE.Vector3(0, 1.8, 18),
      new THREE.Vector3(-18, 2.2, 0),
      new THREE.Vector3(18, 2.2, 0)
    );
    weaponSpawnPoints.push(
      new THREE.Vector3(0, 0.8, 0),
      new THREE.Vector3(0, 1.2, -18),
      new THREE.Vector3(0, 1.2, 18),
      new THREE.Vector3(-18, 1.9, 0),
      new THREE.Vector3(18, 1.9, 0),
      new THREE.Vector3(-8, 0.8, 0),
      new THREE.Vector3(8, 0.8, 0)
    );
    addCrate(-4, 0, -9);
    addCrate(4, 0, 9);
    addCrate(-10, 0, 2);
    addCrate(10, 0, -2);
  } else if (id === 'dojo') {
    const woodMat = new THREE.MeshStandardMaterial({
      map: loadRepeatTexture('assets/textures/bamboo_wood.png', 5, 5),
      roughness: 0.5,
    });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.4 });

    // Giant pond below (visual water)
    const pond = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.18, metalness: 0.12 })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.y = -6.8;
    group.add(pond);

    // Main central dojo deck
    addPlatform(0, -0.5, 0, 22, 1.0, 22, woodMat);
    // 2 wooden temple islands
    addPlatform(-20, 0.2, 0, 11, 1.0, 13, woodMat);
    addPlatform(20, 0.2, 0, 11, 1.0, 13, woodMat);
    // Swinging suspension bridges!
    const bridgeL = addPlatform(-12.75, -0.1, 0, 4.6, 0.45, 3.8, woodMat);
    const bridgeR = addPlatform(12.75, -0.1, 0, 4.6, 0.45, 3.8, woodMat);
    animatedObjects.push((_dt, elapsed) => {
      bridgeL.rotation.x = Math.sin(elapsed * 2.2) * 0.13;
      bridgeR.rotation.x = Math.cos(elapsed * 2.2) * 0.13;
    });

    // Stylized Torii gates / pagoda roofs (non-blocking overhead landmarks)
    for (const xPos of [-20, 20]) {
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 5.5, 10), redMat);
      p1.position.set(xPos - 4, 3.2, -4.5);
      const p2 = p1.clone();
      p2.position.set(xPos + 4, 3.2, -4.5);
      const p3 = p1.clone();
      p3.position.set(xPos - 4, 3.2, 4.5);
      const p4 = p1.clone();
      p4.position.set(xPos + 4, 3.2, 4.5);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.8, 4), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(xPos, 7.1, 0);
      group.add(p1, p2, p3, p4, roof);
    }

    // Air Trampoline pads!
    for (const [tx, tz] of [[0, -8.5], [0, 8.5], [-20, 0], [20, 0]]) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.9, 2.1, 0.35, 18),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 })
      );
      pad.position.set(tx, tx === 0 ? 0.18 : 0.85, tz);
      group.add(pad);
      hazards.push({
        type: 'trampoline',
        x: tx,
        y: tx === 0 ? 0.18 : 0.85,
        z: tz,
        radius: 2.0,
        height: 1.5,
        boostY: 16.5,
      });
    }

    // Bamboo stalks around edges
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.5, 8), greenMat);
      stalk.position.set(Math.cos(a) * 14, 1.5, Math.sin(a) * 14);
      if (Math.abs(stalk.position.z) > 3.5) group.add(stalk);
    }

    spawnPoints.push(
      new THREE.Vector3(-7, 1.2, -7),
      new THREE.Vector3(7, 1.2, 7),
      new THREE.Vector3(-7, 1.2, 7),
      new THREE.Vector3(7, 1.2, -7),
      new THREE.Vector3(-20, 1.6, -3),
      new THREE.Vector3(20, 1.6, 3),
      new THREE.Vector3(-20, 1.6, 3),
      new THREE.Vector3(20, 1.6, -3)
    );
    weaponSpawnPoints.push(
      new THREE.Vector3(0, 0.8, 0),
      new THREE.Vector3(-20, 1.4, 0),
      new THREE.Vector3(20, 1.4, 0),
      new THREE.Vector3(0, 0.8, -5),
      new THREE.Vector3(0, 0.8, 5),
      new THREE.Vector3(-6, 0.8, 0),
      new THREE.Vector3(6, 0.8, 0)
    );
    addCrate(-4, 0, -4);
    addCrate(4, 0, 4);
    addCrate(-18, 0.7, -3.5);
    addCrate(18, 0.7, 3.5);
  } else if (id === 'blocks') {
    const blockTexMat = new THREE.MeshStandardMaterial({
      map: loadRepeatTexture('assets/textures/toy_blocks.png', 6, 6),
      roughness: 0.32,
    });
    const redBlock = new THREE.MeshStandardMaterial({ color: 0xff3b4e, roughness: 0.3 });
    const blueBlock = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.3 });
    const greenBlock = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.3 });
    const yellowBlock = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });

    // Colossal toy room floor platform
    addPlatform(0, -0.5, 0, 32, 1.0, 32, blockTexMat);

    // Stepped climbable block towers in corners
    addPlatform(-10, 0.6, -10, 7, 1.2, 7, redBlock);
    addPlatform(-11, 1.8, -11, 4.5, 1.2, 4.5, yellowBlock);
    addPlatform(-11.5, 3.0, -11.5, 2.8, 1.2, 2.8, blueBlock);

    addPlatform(10, 0.6, 10, 7, 1.2, 7, blueBlock);
    addPlatform(11, 1.8, 11, 4.5, 1.2, 4.5, greenBlock);
    addPlatform(11.5, 3.0, 11.5, 2.8, 1.2, 2.8, redBlock);

    // Block ramps (stepped) leading to central bridge
    addPlatform(0, 0.45, -7, 4.5, 0.9, 3, greenBlock);
    addPlatform(0, 1.35, -4, 4.5, 0.9, 3, yellowBlock);
    addPlatform(0, 2.25, 0, 6.0, 0.9, 6.0, redBlock);
    addPlatform(0, 1.35, 4, 4.5, 0.9, 3, yellowBlock);
    addPlatform(0, 0.45, 7, 4.5, 0.9, 3, greenBlock);

    // Giant Upward Fans pushing players high into the air!
    for (const [fx, fz] of [[-10, 9], [10, -9]]) {
      const fanHousing = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.8, 0.6, 20),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 })
      );
      fanHousing.position.set(fx, 0.3, fz);
      const blades = new THREE.Group();
      blades.position.set(fx, 0.65, fz);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.25 });
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.55), bladeMat);
        blade.rotation.y = (b * Math.PI) / 4;
        blades.add(blade);
      }
      group.add(fanHousing, blades);
      animatedObjects.push((dt) => {
        blades.rotation.y += dt * 9.5;
      });
      hazards.push({
        type: 'fan',
        x: fx,
        y: 0.6,
        z: fz,
        radius: 2.7,
        height: 11,
        boostY: 14.0,
      });
    }

    spawnPoints.push(
      new THREE.Vector3(-11, 1.5, 0),
      new THREE.Vector3(11, 1.5, 0),
      new THREE.Vector3(0, 1.5, -12),
      new THREE.Vector3(0, 1.5, 12),
      new THREE.Vector3(-10, 2.0, -10),
      new THREE.Vector3(10, 2.0, 10),
      new THREE.Vector3(-8, 1.5, 8),
      new THREE.Vector3(8, 1.5, -8)
    );
    weaponSpawnPoints.push(
      new THREE.Vector3(0, 3.3, 0),
      new THREE.Vector3(-11.5, 4.2, -11.5),
      new THREE.Vector3(11.5, 4.2, 11.5),
      new THREE.Vector3(-11, 0.8, 0),
      new THREE.Vector3(11, 0.8, 0),
      new THREE.Vector3(0, 0.8, -11),
      new THREE.Vector3(0, 0.8, 11)
    );
    addCrate(-6, 0, -2);
    addCrate(6, 0, 2);
    addCrate(-5, 0, 9);
    addCrate(5, 0, -9);
  } else {
    // VOLCANO: La Arena Volcánica de Juguete
    const rockMat = new THREE.MeshStandardMaterial({
      map: loadRepeatTexture('assets/textures/volcano_rock.png', 4, 4),
      roughness: 0.58,
    });
    const walkwayMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 });

    // Glowing rubbery lava river below!
    const lava = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({
        color: 0xff6b00,
        emissive: 0xff4500,
        emissiveIntensity: 0.85,
        roughness: 0.28,
      })
    );
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = -2.2;
    group.add(lava);

    // Central volcano rock island
    addPlatform(0, -0.5, 0, 16, 1.8, 16, rockMat);
    // 4 outer rock islands
    addPlatform(-18, -0.2, 0, 10, 1.6, 10, rockMat);
    addPlatform(18, -0.2, 0, 10, 1.6, 10, rockMat);
    addPlatform(0, -0.2, -18, 10, 1.6, 10, rockMat);
    addPlatform(0, -0.2, 18, 10, 1.6, 10, rockMat);

    // Moving walkways connecting islands over the lava!
    addPlatform(-10.5, 0.05, 0, 4.8, 0.5, 3.6, walkwayMat, { axis: 'z', amp: 3.2, speed: 1.4, phase: 0 });
    addPlatform(10.5, 0.05, 0, 4.8, 0.5, 3.6, walkwayMat, { axis: 'z', amp: 3.2, speed: 1.4, phase: Math.PI });
    addPlatform(0, 0.05, -10.5, 3.6, 0.5, 4.8, walkwayMat, { axis: 'x', amp: 3.2, speed: 1.4, phase: 1.5 });
    addPlatform(0, 0.05, 10.5, 3.6, 0.5, 4.8, walkwayMat, { axis: 'x', amp: 3.2, speed: 1.4, phase: 4.5 });

    // Stylized distant toy volcano cones
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x4c1d4b, roughness: 0.6 });
    const glowCap = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xff7b00, emissiveIntensity: 1.2 });
    for (const [vx, vz, sc] of [[-46, -42, 1.3], [48, -36, 1.0], [36, 48, 1.15]]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(12 * sc, 24 * sc, 10), coneMat);
      cone.position.set(vx, 8 * sc, vz);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(2.6 * sc, 10, 8), glowCap);
      cap.position.set(vx, 19.5 * sc, vz);
      group.add(cone, cap);
    }

    spawnPoints.push(
      new THREE.Vector3(-4, 1.5, -4),
      new THREE.Vector3(4, 1.5, 4),
      new THREE.Vector3(-18, 1.5, 0),
      new THREE.Vector3(18, 1.5, 0),
      new THREE.Vector3(0, 1.5, -18),
      new THREE.Vector3(0, 1.5, 18),
      new THREE.Vector3(-4, 1.5, 4),
      new THREE.Vector3(4, 1.5, -4)
    );
    weaponSpawnPoints.push(
      new THREE.Vector3(0, 1.0, 0),
      new THREE.Vector3(-18, 1.2, 0),
      new THREE.Vector3(18, 1.2, 0),
      new THREE.Vector3(0, 1.2, -18),
      new THREE.Vector3(0, 1.2, 18)
    );
    addCrate(-4, 0.4, 0);
    addCrate(4, 0.4, 0);
    addCrate(-18, 0.6, -2.5);
    addCrate(18, 0.6, 2.5);
  }

  const update = (dt: number, elapsed: number) => {
    for (const fn of animatedObjects) fn(dt, elapsed);

    // Update moving platforms
    for (const col of colliders) {
      if (!col.isMoving || !col.mesh) continue;
      const oldX = col.mesh.position.x;
      const oldZ = col.mesh.position.z;
      const offset = Math.sin(elapsed * (col.moveSpeed ?? 1) + (col.movePhase ?? 0)) * (col.moveAmp ?? 2);
      if (col.moveAxis === 'x') {
        col.mesh.position.x = (col.baseX ?? 0) + offset;
      } else {
        col.mesh.position.z = (col.baseZ ?? 0) + offset;
      }
      const dx = col.mesh.position.x - oldX;
      const dz = col.mesh.position.z - oldZ;
      col.minX += dx;
      col.maxX += dx;
      col.minZ += dz;
      col.maxZ += dz;
      col.velX = dt > 0 ? dx / dt : 0;
      col.velZ = dt > 0 ? dz / dt : 0;
    }

    // Update pulsing laser gates
    for (const h of hazards) {
      if (h.type === 'laser_gate' && h.mesh) {
        const on = Math.sin(elapsed * 1.4 + (h.phase ?? 0)) > -0.15;
        h.active = on;
        h.mesh.visible = on;
      }
    }

    // Respawn broken crates periodically
    for (const c of crates) {
      if (!c.alive) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.alive = true;
          c.hp = 35;
          c.mesh.visible = true;
        }
      }
    }
  };

  return {
    meta,
    group,
    colliders,
    hazards,
    spawnPoints,
    weaponSpawnPoints,
    crates,
    update,
  };
}
