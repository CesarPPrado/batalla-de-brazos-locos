// src/main.ts
import * as THREE5 from "three";

// src/audio.ts
var AudioManager = class {
  ctx = null;
  bgmEl = null;
  unlocked = false;
  settings;
  birdCooldown = 0;
  constructor(settings) {
    this.settings = { ...settings };
  }
  updateSettings(settings) {
    this.settings = { ...settings };
    if (this.bgmEl) {
      this.bgmEl.volume = Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.musicVolume));
    }
  }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    if (!this.bgmEl) {
      this.bgmEl = new Audio("assets/audio/bgm_arcade.mp3");
      this.bgmEl.loop = true;
      this.bgmEl.volume = Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.musicVolume));
    }
    if (!this.unlocked) {
      this.unlocked = true;
      void this.bgmEl.play().catch(() => {
        this.unlocked = false;
      });
    }
  }
  get sfxGain() {
    return Math.max(0, Math.min(1, this.settings.masterVolume * this.settings.sfxVolume));
  }
  tone(freqStart, freqEnd, dur, type = "sine", vol = 0.25, delay = 0) {
    if (!this.ctx || this.sfxGain <= 5e-3) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freqStart), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.linearRampToValueAtTime(vol * this.sfxGain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }
  noise(dur, vol = 0.2, filterFreq = 1200, delay = 0) {
    if (!this.ctx || this.sfxGain <= 5e-3) return;
    const now = this.ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.4));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol * this.sfxGain, now);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }
  playClick() {
    this.tone(540, 820, 0.06, "triangle", 0.16);
  }
  playJump() {
    this.tone(190, 460, 0.14, "sine", 0.2);
  }
  playTrampoline() {
    this.tone(160, 680, 0.26, "sine", 0.28);
    this.tone(320, 920, 0.22, "triangle", 0.16, 0.05);
  }
  playRubberPunch(charged = false) {
    if (charged) {
      this.tone(180, 55, 0.24, "sine", 0.38);
      this.tone(360, 140, 0.16, "triangle", 0.24);
      this.noise(0.18, 0.28, 700);
    } else {
      this.tone(240, 85, 0.12, "sine", 0.28);
      this.tone(420, 210, 0.08, "triangle", 0.15);
      this.noise(0.08, 0.16, 950);
    }
  }
  playGrab() {
    this.tone(260, 420, 0.12, "sine", 0.22);
    this.tone(420, 310, 0.1, "sine", 0.15, 0.08);
  }
  playThrow() {
    this.tone(260, 620, 0.07, "sine", 0.18);
    this.tone(560, 170, 0.16, "triangle", 0.24, 0.04);
    this.noise(0.11, 0.2, 1600, 0.02);
  }
  playHitConfirm(heavy = false) {
    if (heavy) {
      this.tone(150, 52, 0.18, "sine", 0.36);
      this.tone(520, 220, 0.1, "triangle", 0.22);
      this.noise(0.12, 0.26, 900);
    } else {
      this.tone(210, 88, 0.1, "sine", 0.26);
      this.tone(640, 340, 0.06, "triangle", 0.16);
      this.noise(0.06, 0.16, 1300);
    }
  }
  playDisarm() {
    this.tone(920, 440, 0.14, "square", 0.18);
    this.tone(1280, 620, 0.12, "triangle", 0.16, 0.06);
  }
  playPickup() {
    this.tone(440, 660, 0.08, "triangle", 0.2);
    this.tone(660, 990, 0.1, "triangle", 0.2, 0.06);
  }
  playCrateBreak() {
    this.noise(0.2, 0.3, 600);
    this.tone(180, 75, 0.16, "sawtooth", 0.2);
  }
  playWeaponSound(sound) {
    switch (sound) {
      case "pan":
        this.tone(860, 780, 0.34, "square", 0.26);
        this.tone(1340, 1210, 0.28, "triangle", 0.24);
        this.tone(2120, 1900, 0.22, "sine", 0.16);
        this.noise(0.12, 0.22, 2400);
        break;
      case "squeak":
        this.tone(950, 1750, 0.09, "sine", 0.3);
        this.tone(1750, 880, 0.11, "sine", 0.28, 0.08);
        break;
      case "wood":
        this.tone(310, 130, 0.12, "triangle", 0.3);
        this.noise(0.08, 0.2, 1100);
        break;
      case "metal":
        this.tone(720, 520, 0.22, "square", 0.22);
        this.tone(1180, 940, 0.18, "triangle", 0.18);
        break;
      case "slap":
        this.noise(0.1, 0.3, 1800);
        this.tone(320, 110, 0.1, "sine", 0.24);
        break;
      case "guitar":
        this.tone(220, 215, 0.3, "sawtooth", 0.2);
        this.tone(330, 325, 0.28, "sawtooth", 0.16);
        this.tone(440, 420, 0.25, "square", 0.12);
        break;
      case "spring":
        this.tone(180, 620, 0.12, "sine", 0.26);
        this.tone(620, 240, 0.12, "sine", 0.22, 0.1);
        this.tone(240, 560, 0.12, "sine", 0.16, 0.2);
        break;
      case "pistol":
      case "smg":
        this.noise(0.08, 0.26, 1500);
        this.tone(340, 90, 0.08, "square", 0.2);
        break;
      case "revolver":
      case "rifle":
      case "sniper":
        this.noise(0.14, 0.34, 950);
        this.tone(260, 65, 0.15, "sawtooth", 0.26);
        break;
      case "shotgun":
        this.noise(0.18, 0.38, 700);
        this.tone(190, 50, 0.18, "sawtooth", 0.3);
        break;
      case "minigun":
        this.noise(0.06, 0.2, 1300);
        this.tone(280, 110, 0.06, "square", 0.16);
        break;
      case "suction":
        this.tone(380, 740, 0.08, "sine", 0.22);
        break;
      case "tennis":
        this.tone(280, 140, 0.12, "sine", 0.3);
        this.tone(520, 260, 0.08, "triangle", 0.15);
        break;
      case "flare":
      case "foam_grenade":
        this.tone(220, 95, 0.18, "sine", 0.32);
        this.noise(0.14, 0.24, 600);
        break;
      case "laser":
        this.tone(1400, 320, 0.14, "sawtooth", 0.22);
        break;
      case "confetti":
        this.noise(0.14, 0.32, 2600);
        this.tone(520, 980, 0.12, "triangle", 0.22);
        break;
    }
  }
  tickBirdChirp(dt, urgency) {
    this.birdCooldown -= dt;
    if (this.birdCooldown <= 0) {
      const rate = Math.max(0.12, 0.52 - urgency * 0.35);
      this.birdCooldown = rate;
      const base = 1350 + urgency * 450 + Math.random() * 200;
      this.tone(base, base * 1.32, 0.055, "sine", 0.15);
      this.tone(base * 1.25, base * 0.95, 0.05, "sine", 0.12, 0.05);
    }
  }
  playKnockout() {
    this.tone(520, 180, 0.22, "triangle", 0.3);
    this.tone(1100, 1550, 0.09, "sine", 0.2, 0.12);
    this.tone(1300, 1750, 0.09, "sine", 0.2, 0.22);
  }
  playRevive() {
    this.tone(330, 440, 0.09, "triangle", 0.22);
    this.tone(440, 587, 0.09, "triangle", 0.22, 0.08);
    this.tone(587, 880, 0.16, "triangle", 0.26, 0.16);
  }
  playDeathTrumpet() {
    this.tone(311, 298, 0.22, "sawtooth", 0.22, 0);
    this.tone(293, 280, 0.22, "sawtooth", 0.22, 0.24);
    this.tone(277, 265, 0.22, "sawtooth", 0.22, 0.48);
    this.tone(261, 228, 0.55, "sawtooth", 0.24, 0.72);
  }
  playVictoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.01, idx === 3 ? 0.45 : 0.15, "triangle", 0.24, idx * 0.13);
    });
  }
};

// src/engine.ts
import * as THREE4 from "three";

// src/arenas.ts
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
var ARENAS = [
  {
    id: "space",
    name: "La Estaci\xF3n Espacial de Espuma",
    desc: "Plataforma flotante, baja gravedad parcial, compuertas l\xE1ser y ca\xEDda al espacio.",
    skyColor: 1448762,
    fogColor: 1975632,
    fallY: -9
  },
  {
    id: "dojo",
    name: "El Dojo Flotante del Bamb\xFA",
    desc: "Templos de madera sobre estanque gigante, puentes colgantes y trampolines de aire.",
    skyColor: 8246268,
    fogColor: 12248829,
    fallY: -7.5
  },
  {
    id: "blocks",
    name: "El Castillo de Bloques Gigantes",
    desc: "Habitaci\xF3n infantil colosal con rampas, torres escalables y ventiladores gigantes.",
    skyColor: 9684477,
    fogColor: 12573694,
    fallY: -10
  },
  {
    id: "volcano",
    name: "La Arena Volc\xE1nica de Juguete",
    desc: "Islas de roca conectadas por pasarelas m\xF3viles sobre lava de goma brillante.",
    skyColor: 3872823,
    fogColor: 6038341,
    fallY: -4.2,
    lavaY: -2.2
  }
];
var texLoader = new THREE.TextureLoader();
var texCache = /* @__PURE__ */ new Map();
var cachedCrateModel = null;
var ARENA_TEXTURE_SPECS = [
  ["assets/textures/space_floor.png", 6, 6],
  ["assets/textures/bamboo_wood.png", 5, 5],
  ["assets/textures/toy_blocks.png", 6, 6],
  ["assets/textures/volcano_rock.png", 4, 4]
];
async function preloadArenaAssets() {
  const tasks = [];
  if (!cachedCrateModel) {
    tasks.push(
      new GLTFLoader().loadAsync("assets/models/crate.glb").then((gltf) => {
        cachedCrateModel = gltf.scene;
      }).catch(() => {
        cachedCrateModel = null;
      })
    );
  }
  for (const [path, rx, ry] of ARENA_TEXTURE_SPECS) {
    const key = `${path}:${rx}:${ry}`;
    if (!texCache.has(key)) {
      tasks.push(
        texLoader.loadAsync(path).then((tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(rx, ry);
          texCache.set(key, tex);
        }).catch(() => {
        })
      );
    }
  }
  await Promise.all(tasks);
}
function loadRepeatTexture(path, repeatX, repeatY) {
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
function buildArena(id) {
  const meta = ARENAS.find((a) => a.id === id) ?? ARENAS[0];
  const group = new THREE.Group();
  const colliders = [];
  const hazards = [];
  const spawnPoints = [];
  const weaponSpawnPoints = [];
  const crates = [];
  const animatedObjects = [];
  const addPlatform = (x, y, z, w, h, d, mat, moving) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    const col = {
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      mesh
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
  const addCrate = (x, y, z) => {
    let mesh;
    if (cachedCrateModel) {
      mesh = cachedCrateModel.clone(true);
      mesh.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
    } else {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.1, 1.1),
        new THREE.MeshStandardMaterial({ color: 13141052, roughness: 0.65 })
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
  if (id === "space") {
    const floorMat = new THREE.MeshStandardMaterial({
      map: loadRepeatTexture("assets/textures/space_floor.png", 6, 6),
      roughness: 0.42
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 3718648, roughness: 0.3, emissive: 481669 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 14870768, roughness: 0.45 });
    addPlatform(0, -0.5, 0, 26, 1, 26, floorMat);
    addPlatform(0, 0.3, -18, 10, 0.8, 8, floorMat);
    addPlatform(0, 0.3, 18, 10, 0.8, 8, floorMat);
    addPlatform(-18, 1, 0, 8, 0.8, 10, floorMat);
    addPlatform(18, 1, 0, 8, 0.8, 10, floorMat);
    addPlatform(0, -0.1, -13.5, 4.5, 0.5, 3, trimMat);
    addPlatform(0, -0.1, 13.5, 4.5, 0.5, 3, trimMat);
    addPlatform(-13.5, 0.3, 0, 3, 0.5, 4.5, trimMat);
    addPlatform(13.5, 0.3, 0, 3, 0.5, 4.5, trimMat);
    addPlatform(-6, 0.75, -6, 3, 1.5, 1.2, wallMat);
    addPlatform(6, 0.75, 6, 3, 1.5, 1.2, wallMat);
    addPlatform(6, 0.75, -6, 1.2, 1.5, 3, wallMat);
    addPlatform(-6, 0.75, 6, 1.2, 1.5, 3, wallMat);
    const lowGravPad = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.5, 0.12, 24),
      new THREE.MeshStandardMaterial({
        color: 2282478,
        emissive: 561586,
        emissiveIntensity: 0.7,
        transparent: true,
        opacity: 0.75
      })
    );
    lowGravPad.position.set(0, 0.08, 0);
    group.add(lowGravPad);
    hazards.push({ type: "low_gravity", x: 0, y: 0, z: 0, radius: 5.8, height: 10 });
    for (const [idx, zPos] of [-13.5, 13.5].entries()) {
      const gateGroup = new THREE.Group();
      gateGroup.position.set(0, 0.15, zPos);
      const pillarMat = new THREE.MeshStandardMaterial({ color: 4674921, roughness: 0.4 });
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.2, 0.45), pillarMat);
      pL.position.set(-2.2, 1.6, 0);
      const pR = pL.clone();
      pR.position.x = 2.2;
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 2.2, 0.25),
        new THREE.MeshStandardMaterial({
          color: 16722517,
          emissive: 16716100,
          emissiveIntensity: 1.5,
          transparent: true,
          opacity: 0.78
        })
      );
      beam.position.set(0, 1.4, 0);
      gateGroup.add(pL, pR, beam);
      group.add(gateGroup);
      hazards.push({
        type: "laser_gate",
        x: 0,
        y: 1.4,
        z: zPos,
        radius: 2,
        height: 2.5,
        mesh: beam,
        active: true,
        phase: idx * Math.PI
      });
    }
    const planet1 = new THREE.Mesh(
      new THREE.SphereGeometry(8, 20, 16),
      new THREE.MeshStandardMaterial({ color: 16743252, roughness: 0.5 })
    );
    planet1.position.set(-48, 26, -55);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(12, 1.2, 8, 32),
      new THREE.MeshStandardMaterial({ color: 16638023, roughness: 0.4 })
    );
    ring.rotation.x = Math.PI * 0.38;
    planet1.add(ring);
    group.add(planet1);
    const planet2 = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 14),
      new THREE.MeshStandardMaterial({ color: 3718648, roughness: 0.45 })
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
  } else if (id === "dojo") {
    const woodMat = new THREE.MeshStandardMaterial({
      map: loadRepeatTexture("assets/textures/bamboo_wood.png", 5, 5),
      roughness: 0.5
    });
    const redMat = new THREE.MeshStandardMaterial({ color: 14427686, roughness: 0.42 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 1976635, roughness: 0.55 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 4906624, roughness: 0.4 });
    const pond = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 959977, roughness: 0.18, metalness: 0.12 })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.y = -6.8;
    group.add(pond);
    addPlatform(0, -0.5, 0, 22, 1, 22, woodMat);
    addPlatform(-20, 0.2, 0, 11, 1, 13, woodMat);
    addPlatform(20, 0.2, 0, 11, 1, 13, woodMat);
    const bridgeL = addPlatform(-12.75, -0.1, 0, 4.6, 0.45, 3.8, woodMat);
    const bridgeR = addPlatform(12.75, -0.1, 0, 4.6, 0.45, 3.8, woodMat);
    animatedObjects.push((_dt, elapsed) => {
      bridgeL.rotation.x = Math.sin(elapsed * 2.2) * 0.13;
      bridgeR.rotation.x = Math.cos(elapsed * 2.2) * 0.13;
    });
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
    for (const [tx, tz] of [[0, -8.5], [0, 8.5], [-20, 0], [20, 0]]) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.9, 2.1, 0.35, 18),
        new THREE.MeshStandardMaterial({ color: 3718648, emissive: 165063, emissiveIntensity: 0.6 })
      );
      pad.position.set(tx, tx === 0 ? 0.18 : 0.85, tz);
      group.add(pad);
      hazards.push({
        type: "trampoline",
        x: tx,
        y: tx === 0 ? 0.18 : 0.85,
        z: tz,
        radius: 2,
        height: 1.5,
        boostY: 16.5
      });
    }
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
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
  } else if (id === "blocks") {
    const blockTexMat = new THREE.MeshStandardMaterial({
      map: loadRepeatTexture("assets/textures/toy_blocks.png", 6, 6),
      roughness: 0.32
    });
    const redBlock = new THREE.MeshStandardMaterial({ color: 16726862, roughness: 0.3 });
    const blueBlock = new THREE.MeshStandardMaterial({ color: 3900150, roughness: 0.3 });
    const greenBlock = new THREE.MeshStandardMaterial({ color: 2278750, roughness: 0.3 });
    const yellowBlock = new THREE.MeshStandardMaterial({ color: 16436245, roughness: 0.3 });
    addPlatform(0, -0.5, 0, 32, 1, 32, blockTexMat);
    addPlatform(-10, 0.6, -10, 7, 1.2, 7, redBlock);
    addPlatform(-11, 1.8, -11, 4.5, 1.2, 4.5, yellowBlock);
    addPlatform(-11.5, 3, -11.5, 2.8, 1.2, 2.8, blueBlock);
    addPlatform(10, 0.6, 10, 7, 1.2, 7, blueBlock);
    addPlatform(11, 1.8, 11, 4.5, 1.2, 4.5, greenBlock);
    addPlatform(11.5, 3, 11.5, 2.8, 1.2, 2.8, redBlock);
    addPlatform(0, 0.45, -7, 4.5, 0.9, 3, greenBlock);
    addPlatform(0, 1.35, -4, 4.5, 0.9, 3, yellowBlock);
    addPlatform(0, 2.25, 0, 6, 0.9, 6, redBlock);
    addPlatform(0, 1.35, 4, 4.5, 0.9, 3, yellowBlock);
    addPlatform(0, 0.45, 7, 4.5, 0.9, 3, greenBlock);
    for (const [fx, fz] of [[-10, 9], [10, -9]]) {
      const fanHousing = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 2.8, 0.6, 20),
        new THREE.MeshStandardMaterial({ color: 4674921, roughness: 0.4 })
      );
      fanHousing.position.set(fx, 0.3, fz);
      const blades = new THREE.Group();
      blades.position.set(fx, 0.65, fz);
      const bladeMat = new THREE.MeshStandardMaterial({ color: 2282478, roughness: 0.25 });
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.55), bladeMat);
        blade.rotation.y = b * Math.PI / 4;
        blades.add(blade);
      }
      group.add(fanHousing, blades);
      animatedObjects.push((dt) => {
        blades.rotation.y += dt * 9.5;
      });
      hazards.push({
        type: "fan",
        x: fx,
        y: 0.6,
        z: fz,
        radius: 2.7,
        height: 11,
        boostY: 14
      });
    }
    spawnPoints.push(
      new THREE.Vector3(-11, 1.5, 0),
      new THREE.Vector3(11, 1.5, 0),
      new THREE.Vector3(0, 1.5, -12),
      new THREE.Vector3(0, 1.5, 12),
      new THREE.Vector3(-10, 2, -10),
      new THREE.Vector3(10, 2, 10),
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
    const rockMat = new THREE.MeshStandardMaterial({
      map: loadRepeatTexture("assets/textures/volcano_rock.png", 4, 4),
      roughness: 0.58
    });
    const walkwayMat = new THREE.MeshStandardMaterial({ color: 16347926, roughness: 0.42 });
    const lava = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({
        color: 16739072,
        emissive: 16729344,
        emissiveIntensity: 0.85,
        roughness: 0.28
      })
    );
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = -2.2;
    group.add(lava);
    addPlatform(0, -0.5, 0, 16, 1.8, 16, rockMat);
    addPlatform(-18, -0.2, 0, 10, 1.6, 10, rockMat);
    addPlatform(18, -0.2, 0, 10, 1.6, 10, rockMat);
    addPlatform(0, -0.2, -18, 10, 1.6, 10, rockMat);
    addPlatform(0, -0.2, 18, 10, 1.6, 10, rockMat);
    addPlatform(-10.5, 0.05, 0, 4.8, 0.5, 3.6, walkwayMat, { axis: "z", amp: 3.2, speed: 1.4, phase: 0 });
    addPlatform(10.5, 0.05, 0, 4.8, 0.5, 3.6, walkwayMat, { axis: "z", amp: 3.2, speed: 1.4, phase: Math.PI });
    addPlatform(0, 0.05, -10.5, 3.6, 0.5, 4.8, walkwayMat, { axis: "x", amp: 3.2, speed: 1.4, phase: 1.5 });
    addPlatform(0, 0.05, 10.5, 3.6, 0.5, 4.8, walkwayMat, { axis: "x", amp: 3.2, speed: 1.4, phase: 4.5 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 4988235, roughness: 0.6 });
    const glowCap = new THREE.MeshStandardMaterial({ color: 16707722, emissive: 16743168, emissiveIntensity: 1.2 });
    for (const [vx, vz, sc] of [[-46, -42, 1.3], [48, -36, 1], [36, 48, 1.15]]) {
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
      new THREE.Vector3(0, 1, 0),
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
  const update = (dt, elapsed) => {
    for (const fn of animatedObjects) fn(dt, elapsed);
    for (const col of colliders) {
      if (!col.isMoving || !col.mesh) continue;
      const oldX = col.mesh.position.x;
      const oldZ = col.mesh.position.z;
      const offset = Math.sin(elapsed * (col.moveSpeed ?? 1) + (col.movePhase ?? 0)) * (col.moveAmp ?? 2);
      if (col.moveAxis === "x") {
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
    for (const h of hazards) {
      if (h.type === "laser_gate" && h.mesh) {
        const on = Math.sin(elapsed * 1.4 + (h.phase ?? 0)) > -0.15;
        h.active = on;
        h.mesh.visible = on;
      }
    }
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
    update
  };
}

// src/character.ts
import * as THREE3 from "three";
import { GLTFLoader as GLTFLoader2 } from "three/addons/loaders/GLTFLoader.js";

// src/data/cosmetics.ts
var PLAYER_COLORS = [
  { id: "red", name: "Rojo", hex: 16721459, css: "#ff2633" },
  { id: "yellow", name: "Amarillo", hex: 16764698, css: "#ffcf1a" },
  { id: "green", name: "Verde", hex: 2281817, css: "#22d159" },
  { id: "blue", name: "Azul", hex: 2524415, css: "#2684ff" },
  { id: "purple", name: "Morado", hex: 10898943, css: "#a64dff" },
  { id: "orange", name: "Naranja", hex: 16743196, css: "#ff7b1c" }
];
var PLAYER_SUITS = [
  { id: "base", name: "Cuerpo base liso", sleeveColor: null, cuffColor: 16777215 },
  { id: "frog", name: "Traje de rana saltarina", sleeveColor: 3787082, cuffColor: 12777840 },
  { id: "shark", name: "Traje de tibur\xF3n", sleeveColor: 4947624, cuffColor: 15135482 },
  { id: "panda", name: "Traje de panda", sleeveColor: 2302762, cuffColor: 16250874 },
  { id: "astronaut", name: "Traje de astronauta retro", sleeveColor: 15857145, cuffColor: 16739115 },
  { id: "robot", name: "Traje de robot de cart\xF3n", sleeveColor: 12948317, cuffColor: 9067826 }
];
var BOT_DIFFICULTIES = [
  { id: "recluta", name: "Recluta", speedMult: 0.72, aimError: 0.28, attackRate: 0.55, mashRate: 3 },
  { id: "soldado", name: "Soldado", speedMult: 0.85, aimError: 0.19, attackRate: 0.78, mashRate: 4.5 },
  { id: "sargento", name: "Sargento", speedMult: 0.96, aimError: 0.13, attackRate: 1, mashRate: 6 },
  { id: "teniente", name: "Teniente", speedMult: 1.06, aimError: 0.08, attackRate: 1.22, mashRate: 7.5 },
  { id: "capitan", name: "Capit\xE1n", speedMult: 1.16, aimError: 0.04, attackRate: 1.45, mashRate: 9.2 }
];
function getColorDef(id) {
  return PLAYER_COLORS.find((c) => c.id === id) ?? PLAYER_COLORS[0];
}
function getSuitDef(id) {
  return PLAYER_SUITS.find((s) => s.id === id) ?? PLAYER_SUITS[0];
}
function getDifficultyDef(id) {
  return BOT_DIFFICULTIES.find((d) => d.id === id) ?? BOT_DIFFICULTIES[1];
}

// src/data/weapons.ts
import * as THREE2 from "three";
var WEAPONS = [
  // ===== 15 ARMAS BLANCAS / CONTUNDENTES (Enfocadas en llenar el medidor de Noqueo) =====
  {
    id: "sarten",
    name: "Sart\xE9n de hierro",
    category: "melee",
    healthDamage: 12,
    stunDamage: 46,
    knockback: 11,
    range: 2.8,
    cooldown: 0.52,
    ammo: 0,
    color: 2961720,
    accentColor: 5396580,
    sound: "pan",
    shape: "pan"
  },
  {
    id: "bate_madera",
    name: "Bate de madera",
    category: "melee",
    healthDamage: 14,
    stunDamage: 42,
    knockback: 13,
    range: 2.9,
    cooldown: 0.5,
    ammo: 0,
    color: 13208139,
    accentColor: 6173714,
    sound: "wood",
    shape: "bat"
  },
  {
    id: "bate_espuma",
    name: "Bate de espuma gigante",
    category: "melee",
    healthDamage: 6,
    stunDamage: 38,
    knockback: 17,
    range: 3.3,
    cooldown: 0.55,
    ammo: 0,
    color: 2282478,
    accentColor: 16436245,
    sound: "squeak",
    shape: "foam_bat"
  },
  {
    id: "espada_plastico",
    name: "Espada de pl\xE1stico",
    category: "melee",
    healthDamage: 15,
    stunDamage: 32,
    knockback: 8,
    range: 3,
    cooldown: 0.36,
    ammo: 0,
    color: 3718648,
    accentColor: 16436245,
    sound: "slap",
    shape: "sword"
  },
  {
    id: "katana_bambu",
    name: "Katana de bamb\xFA",
    category: "melee",
    healthDamage: 18,
    stunDamage: 36,
    knockback: 9,
    range: 3.2,
    cooldown: 0.34,
    ammo: 0,
    color: 8702998,
    accentColor: 1976635,
    sound: "wood",
    shape: "katana"
  },
  {
    id: "martillo_inflable",
    name: "Martillo inflable chill\xF3n",
    category: "melee",
    healthDamage: 4,
    stunDamage: 52,
    knockback: 16,
    range: 3.1,
    cooldown: 0.48,
    ammo: 0,
    color: 16726891,
    accentColor: 16769333,
    sound: "squeak",
    shape: "hammer"
  },
  {
    id: "mazo_goma",
    name: "Mazo de goma gigante",
    category: "melee",
    healthDamage: 14,
    stunDamage: 58,
    knockback: 18,
    range: 3.2,
    cooldown: 0.68,
    ammo: 0,
    color: 9647082,
    accentColor: 16347926,
    sound: "slap",
    shape: "mallet"
  },
  {
    id: "pescado_congelado",
    name: "Pescado congelado",
    category: "melee",
    healthDamage: 10,
    stunDamage: 44,
    knockback: 12,
    range: 2.7,
    cooldown: 0.42,
    ammo: 0,
    color: 6809849,
    accentColor: 165063,
    sound: "slap",
    shape: "fish"
  },
  {
    id: "guitarra_electrica",
    name: "Guitarra el\xE9ctrica",
    category: "melee",
    healthDamage: 16,
    stunDamage: 48,
    knockback: 14,
    range: 3.1,
    cooldown: 0.54,
    ammo: 0,
    color: 15680580,
    accentColor: 16707722,
    sound: "guitar",
    shape: "guitar"
  },
  {
    id: "tuberia_metal",
    name: "Tuber\xEDa de metal",
    category: "melee",
    healthDamage: 18,
    stunDamage: 45,
    knockback: 11,
    range: 2.9,
    cooldown: 0.48,
    ammo: 0,
    color: 9741240,
    accentColor: 4674921,
    sound: "metal",
    shape: "pipe"
  },
  {
    id: "llave_inglesa",
    name: "Llave inglesa gigante",
    category: "melee",
    healthDamage: 16,
    stunDamage: 50,
    knockback: 13,
    range: 3,
    cooldown: 0.56,
    ammo: 0,
    color: 13358561,
    accentColor: 15680580,
    sound: "metal",
    shape: "wrench"
  },
  {
    id: "palo_golf",
    name: "Palo de golf",
    category: "melee",
    healthDamage: 13,
    stunDamage: 38,
    knockback: 19,
    range: 3.2,
    cooldown: 0.46,
    ammo: 0,
    color: 14870768,
    accentColor: 1483594,
    sound: "metal",
    shape: "golf"
  },
  {
    id: "cartel_stop",
    name: "Cartel de STOP",
    category: "melee",
    healthDamage: 17,
    stunDamage: 55,
    knockback: 16,
    range: 3.3,
    cooldown: 0.62,
    ammo: 0,
    color: 14427686,
    accentColor: 16777215,
    sound: "pan",
    shape: "stop_sign"
  },
  {
    id: "baguette_duro",
    name: "Baguette duro",
    category: "melee",
    healthDamage: 11,
    stunDamage: 41,
    knockback: 10,
    range: 2.8,
    cooldown: 0.4,
    ammo: 0,
    color: 14261059,
    accentColor: 9590549,
    sound: "wood",
    shape: "baguette"
  },
  {
    id: "guante_resorte",
    name: "Guante de boxeo en resorte",
    category: "melee",
    healthDamage: 10,
    stunDamage: 54,
    knockback: 22,
    range: 3.6,
    cooldown: 0.58,
    ammo: 0,
    color: 14753096,
    accentColor: 13751771,
    sound: "spring",
    shape: "spring_glove"
  },
  // ===== 15 ARMAS DE FUEGO / DISTANCIA (Enfocadas en reducir la salud hacia la Muerte) =====
  {
    id: "pistola_clasica",
    name: "Pistola cl\xE1sica",
    category: "ranged",
    healthDamage: 22,
    stunDamage: 4,
    knockback: 4,
    range: 48,
    cooldown: 0.3,
    ammo: 14,
    projectileSpeed: 65,
    color: 3359061,
    accentColor: 9741240,
    sound: "pistol",
    shape: "pistol"
  },
  {
    id: "revolver_pesado",
    name: "Rev\xF3lver pesado",
    category: "ranged",
    healthDamage: 42,
    stunDamage: 8,
    knockback: 8,
    range: 55,
    cooldown: 0.62,
    ammo: 6,
    projectileSpeed: 72,
    color: 13358561,
    accentColor: 8138002,
    sound: "revolver",
    shape: "revolver"
  },
  {
    id: "pistolas_dobles",
    name: "Pistolas dobles",
    category: "ranged",
    healthDamage: 16,
    stunDamage: 3,
    knockback: 3,
    range: 44,
    cooldown: 0.16,
    ammo: 24,
    spread: 0.035,
    projectileSpeed: 64,
    color: 1976635,
    accentColor: 16436245,
    sound: "pistol",
    shape: "dual_pistols"
  },
  {
    id: "escopeta_recortada",
    name: "Escopeta recortada",
    category: "ranged",
    healthDamage: 13,
    stunDamage: 4,
    knockback: 11,
    range: 24,
    cooldown: 0.72,
    ammo: 6,
    pellets: 6,
    spread: 0.11,
    projectileSpeed: 58,
    color: 4674921,
    accentColor: 10105874,
    sound: "shotgun",
    shape: "sawed_off"
  },
  {
    id: "escopeta_corredera",
    name: "Escopeta de corredera",
    category: "ranged",
    healthDamage: 12,
    stunDamage: 3,
    knockback: 9,
    range: 30,
    cooldown: 0.65,
    ammo: 8,
    pellets: 6,
    spread: 0.075,
    projectileSpeed: 62,
    color: 3359061,
    accentColor: 16347926,
    sound: "shotgun",
    shape: "shotgun"
  },
  {
    id: "subfusil",
    name: "Subfusil",
    category: "ranged",
    healthDamage: 11,
    stunDamage: 2,
    knockback: 2.5,
    range: 40,
    cooldown: 0.11,
    ammo: 30,
    spread: 0.045,
    projectileSpeed: 66,
    color: 1976635,
    accentColor: 3718648,
    sound: "smg",
    shape: "smg"
  },
  {
    id: "rifle_asalto",
    name: "Rifle de asalto",
    category: "ranged",
    healthDamage: 17,
    stunDamage: 3,
    knockback: 3.5,
    range: 56,
    cooldown: 0.14,
    ammo: 28,
    spread: 0.025,
    projectileSpeed: 74,
    color: 2565930,
    accentColor: 2278750,
    sound: "rifle",
    shape: "rifle"
  },
  {
    id: "francotirador",
    name: "Rifle de francotirador",
    category: "ranged",
    healthDamage: 68,
    stunDamage: 10,
    knockback: 11,
    range: 90,
    cooldown: 1.05,
    ammo: 5,
    spread: 4e-3,
    projectileSpeed: 98,
    color: 1976635,
    accentColor: 15680580,
    sound: "sniper",
    shape: "sniper"
  },
  {
    id: "ballesta_ventosas",
    name: "Ballesta de ventosas",
    category: "ranged",
    healthDamage: 34,
    stunDamage: 18,
    knockback: 9,
    range: 50,
    cooldown: 0.62,
    ammo: 10,
    projectileSpeed: 48,
    color: 9133302,
    accentColor: 16726862,
    sound: "suction",
    shape: "crossbow"
  },
  {
    id: "canon_tenis",
    name: "Ca\xF1\xF3n de pelotas de tenis",
    category: "ranged",
    healthDamage: 24,
    stunDamage: 20,
    knockback: 12,
    range: 46,
    cooldown: 0.36,
    ammo: 15,
    projectileSpeed: 44,
    color: 2450411,
    accentColor: 14285213,
    sound: "tennis",
    shape: "tennis_cannon"
  },
  {
    id: "pistola_bengalas",
    name: "Pistola de bengalas",
    category: "ranged",
    healthDamage: 38,
    stunDamage: 12,
    knockback: 10,
    range: 46,
    cooldown: 0.78,
    ammo: 6,
    projectileSpeed: 40,
    splashRadius: 2.8,
    color: 16347926,
    accentColor: 16707722,
    sound: "flare",
    shape: "flare_gun"
  },
  {
    id: "ametralladora_pesada",
    name: "Ametralladora pesada",
    category: "ranged",
    healthDamage: 12,
    stunDamage: 2,
    knockback: 3,
    range: 50,
    cooldown: 0.085,
    ammo: 50,
    spread: 0.055,
    projectileSpeed: 70,
    color: 4144966,
    accentColor: 16096779,
    sound: "minigun",
    shape: "minigun"
  },
  {
    id: "lanzagranadas_espuma",
    name: "Lanzagranadas de espuma",
    category: "ranged",
    healthDamage: 46,
    stunDamage: 24,
    knockback: 16,
    range: 42,
    cooldown: 0.9,
    ammo: 6,
    projectileSpeed: 32,
    splashRadius: 4,
    color: 440020,
    accentColor: 16743168,
    sound: "foam_grenade",
    shape: "grenade_launcher"
  },
  {
    id: "pistola_laser",
    name: "Pistola l\xE1ser arcade",
    category: "ranged",
    healthDamage: 26,
    stunDamage: 6,
    knockback: 5,
    range: 64,
    cooldown: 0.24,
    ammo: 18,
    projectileSpeed: 88,
    color: 11032055,
    accentColor: 2282478,
    sound: "laser",
    shape: "laser_pistol"
  },
  {
    id: "canon_confeti",
    name: "Ca\xF1\xF3n de confeti",
    category: "ranged",
    healthDamage: 14,
    stunDamage: 12,
    knockback: 18,
    range: 22,
    cooldown: 0.65,
    ammo: 10,
    pellets: 7,
    spread: 0.14,
    projectileSpeed: 42,
    color: 15485081,
    accentColor: 16638023,
    sound: "confetti",
    shape: "confetti_cannon"
  }
];
var MELEE_WEAPONS = WEAPONS.filter((w) => w.category === "melee");
var RANGED_WEAPONS = WEAPONS.filter((w) => w.category === "ranged");
function buildWeaponMesh(def) {
  const g = new THREE2.Group();
  const mainMat = new THREE2.MeshStandardMaterial({
    color: def.color,
    roughness: 0.35,
    metalness: def.category === "ranged" ? 0.35 : 0.18
  });
  const accMat = new THREE2.MeshStandardMaterial({
    color: def.accentColor,
    roughness: 0.35,
    metalness: 0.15
  });
  const addBox = (w, h, d, x, y, z, mat = mainMat) => {
    const m = new THREE2.Mesh(new THREE2.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const addCyl = (rt, rb, h, x, y, z, mat = mainMat, rx = 0, rz = 0) => {
    const m = new THREE2.Mesh(new THREE2.CylinderGeometry(rt, rb, h, 12), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  switch (def.shape) {
    case "pan":
      addCyl(0.035, 0.035, 0.4, 0, 0.15, 0, accMat);
      addCyl(0.26, 0.24, 0.07, 0, 0.56, 0, mainMat, Math.PI / 2);
      break;
    case "bat":
    case "foam_bat": {
      const s = def.shape === "foam_bat" ? 1.45 : 1;
      addCyl(0.045 * s, 0.03 * s, 0.32, 0, 0.16, 0, accMat);
      addCyl(0.095 * s, 0.05 * s, 0.65, 0, 0.62, 0, mainMat);
      break;
    }
    case "sword":
    case "katana":
      addCyl(0.03, 0.03, 0.28, 0, 0.12, 0, accMat);
      addBox(0.24, 0.04, 0.08, 0, 0.27, 0, accMat);
      addBox(def.shape === "katana" ? 0.04 : 0.09, 0.85, 0.025, 0, 0.7, 0, mainMat);
      break;
    case "hammer":
    case "mallet":
      addCyl(0.038, 0.038, 0.68, 0, 0.32, 0, accMat);
      addCyl(0.19, 0.19, 0.44, 0, 0.68, 0, mainMat, 0, Math.PI / 2);
      addCyl(0.2, 0.2, 0.06, -0.22, 0.68, 0, accMat, 0, Math.PI / 2);
      addCyl(0.2, 0.2, 0.06, 0.22, 0.68, 0, accMat, 0, Math.PI / 2);
      break;
    case "fish": {
      const body = new THREE2.Mesh(new THREE2.SphereGeometry(0.16, 12, 10), mainMat);
      body.scale.set(0.55, 2.3, 0.9);
      body.position.set(0, 0.48, 0);
      g.add(body);
      addBox(0.04, 0.2, 0.28, 0, 0.08, 0, accMat);
      break;
    }
    case "guitar":
      addBox(0.09, 0.56, 0.04, 0, 0.25, 0, accMat);
      addBox(0.36, 0.46, 0.08, 0, 0.68, 0, mainMat);
      addBox(0.18, 0.08, 0.1, 0, 0.64, 0, accMat);
      break;
    case "pipe":
      addCyl(0.048, 0.048, 0.9, 0, 0.44, 0, mainMat);
      addCyl(0.072, 0.072, 0.08, 0, 0.85, 0, accMat);
      break;
    case "wrench":
      addBox(0.08, 0.75, 0.04, 0, 0.36, 0, mainMat);
      addBox(0.28, 0.14, 0.06, 0, 0.78, 0, accMat);
      addBox(0.08, 0.16, 0.06, -0.1, 0.88, 0, accMat);
      addBox(0.08, 0.16, 0.06, 0.1, 0.88, 0, accMat);
      break;
    case "golf":
      addCyl(0.022, 0.022, 0.95, 0, 0.46, 0, mainMat);
      addBox(0.2, 0.09, 0.08, 0.08, 0.92, 0, accMat);
      break;
    case "stop_sign":
      addCyl(0.032, 0.032, 0.95, 0, 0.44, 0, accMat);
      addCyl(0.28, 0.28, 0.035, 0, 0.96, 0, mainMat, Math.PI / 2);
      break;
    case "baguette":
      addCyl(0.085, 0.075, 0.88, 0, 0.44, 0, mainMat);
      addBox(0.14, 0.03, 0.03, 0, 0.36, 0.07, accMat);
      addBox(0.14, 0.03, 0.03, 0, 0.56, 0.07, accMat);
      break;
    case "spring_glove": {
      addCyl(0.03, 0.03, 0.55, 0, 0.28, 0, accMat);
      const glove = new THREE2.Mesh(new THREE2.SphereGeometry(0.18, 12, 10), mainMat);
      glove.position.set(0, 0.65, 0);
      g.add(glove);
      break;
    }
    case "pistol":
    case "revolver":
    case "flare_gun":
    case "laser_pistol":
      addBox(0.08, 0.18, 0.1, 0, -0.04, 0.06, accMat);
      addBox(0.09, 0.1, 0.38, 0, 0.08, -0.06, mainMat);
      if (def.shape === "laser_pistol") {
        addCyl(0.04, 0.04, 0.22, 0, 0.08, -0.32, accMat, Math.PI / 2);
      }
      break;
    case "dual_pistols":
      addBox(0.07, 0.16, 0.09, -0.1, -0.04, 0.05, accMat);
      addBox(0.08, 0.09, 0.34, -0.1, 0.07, -0.05, mainMat);
      addBox(0.07, 0.16, 0.09, 0.1, -0.04, 0.05, accMat);
      addBox(0.08, 0.09, 0.34, 0.1, 0.07, -0.05, mainMat);
      break;
    case "sawed_off":
    case "shotgun": {
      const len = def.shape === "shotgun" ? 0.72 : 0.48;
      addBox(0.1, 0.14, 0.24, 0, 0, 0.14, accMat);
      addCyl(0.04, 0.04, len, 0, 0.09, -len * 0.4, mainMat, Math.PI / 2);
      addCyl(0.036, 0.036, len * 0.7, 0, 0.02, -len * 0.35, accMat, Math.PI / 2);
      break;
    }
    case "smg":
    case "rifle":
    case "sniper": {
      const len = def.shape === "sniper" ? 0.98 : def.shape === "rifle" ? 0.76 : 0.52;
      addBox(0.09, 0.15, 0.22, 0, -0.02, 0.12, accMat);
      addBox(0.1, 0.13, len, 0, 0.08, -len * 0.35, mainMat);
      addBox(0.06, 0.22, 0.09, 0, -0.08, -0.12, accMat);
      if (def.shape === "sniper") {
        addCyl(0.042, 0.042, 0.32, 0, 0.2, -0.16, accMat, Math.PI / 2);
      }
      break;
    }
    case "crossbow":
      addBox(0.09, 0.1, 0.58, 0, 0.06, -0.1, mainMat);
      addBox(0.62, 0.05, 0.08, 0, 0.09, -0.34, accMat);
      break;
    case "tennis_cannon":
    case "grenade_launcher":
    case "confetti_cannon":
      addBox(0.11, 0.18, 0.14, 0, -0.05, 0.1, accMat);
      addCyl(0.13, 0.11, 0.58, 0, 0.1, -0.18, mainMat, Math.PI / 2);
      addCyl(0.145, 0.145, 0.08, 0, 0.1, -0.46, accMat, Math.PI / 2);
      break;
    case "minigun":
      addBox(0.18, 0.2, 0.36, 0, 0.04, 0.04, accMat);
      addCyl(0.032, 0.032, 0.68, -0.05, 0.08, -0.42, mainMat, Math.PI / 2);
      addCyl(0.032, 0.032, 0.68, 0.05, 0.08, -0.42, mainMat, Math.PI / 2);
      addCyl(0.032, 0.032, 0.68, 0, 0, -0.42, mainMat, Math.PI / 2);
      break;
  }
  return g;
}

// src/character.ts
var cachedGummyTemplate = null;
async function preloadCharacterModel() {
  if (cachedGummyTemplate) return;
  const loader = new GLTFLoader2();
  try {
    const gltf = await loader.loadAsync("assets/models/gummy_fighter.glb");
    cachedGummyTemplate = gltf.scene;
  } catch (err) {
    console.warn("Failed to load gummy_fighter.glb, using fallback procedural mesh", err);
    cachedGummyTemplate = createFallbackGummyModel();
  }
}
function createFallbackGummyModel() {
  const root = new THREE3.Group();
  root.name = "GummyRoot";
  const bodyMat = new THREE3.MeshStandardMaterial({ color: 16721459, roughness: 0.34, metalness: 0.02 });
  const eyeMat = new THREE3.MeshStandardMaterial({ color: 16777215, roughness: 0.18 });
  const torso = new THREE3.Mesh(new THREE3.SphereGeometry(0.32, 18, 14), bodyMat);
  torso.scale.set(1.05, 1.32, 0.82);
  torso.position.set(0, 0.86, 0);
  torso.name = "Torso";
  root.add(torso);
  const headPivot = new THREE3.Group();
  headPivot.name = "HeadPivot";
  headPivot.position.set(0, 1.24, 0);
  root.add(headPivot);
  const head = new THREE3.Mesh(new THREE3.SphereGeometry(0.3, 18, 14), bodyMat);
  head.position.set(0, 0.25, 0);
  head.name = "Head";
  headPivot.add(head);
  for (const [side, nm] of [[-1, "EyeL"], [1, "EyeR"]]) {
    const eye = new THREE3.Mesh(new THREE3.SphereGeometry(0.068, 12, 10), eyeMat);
    eye.scale.set(1.05, 1.15, 0.42);
    eye.position.set(side * 0.125, 0.27, 0.265);
    eye.name = nm;
    headPivot.add(eye);
  }
  for (const [side, nm] of [[-1, "LegL"], [1, "LegR"]]) {
    const p = new THREE3.Group();
    p.name = `${nm}Pivot`;
    p.position.set(side * 0.17, 0.54, 0);
    const leg = new THREE3.Mesh(new THREE3.CylinderGeometry(0.145, 0.065, 0.5, 14), bodyMat);
    leg.position.set(side * 0.04, -0.25, 0);
    p.add(leg);
    root.add(p);
  }
  for (const [side, nm] of [[-1, "ArmL"], [1, "ArmR"]]) {
    const p = new THREE3.Group();
    p.name = `${nm}Pivot`;
    p.position.set(side * 0.34, 1.14, 0);
    const arm = new THREE3.Mesh(new THREE3.CylinderGeometry(0.102, 0.062, 0.66, 14), bodyMat);
    arm.position.set(side * 0.06, -0.33, 0);
    p.add(arm);
    const fist = new THREE3.Mesh(new THREE3.SphereGeometry(0.105, 12, 10), bodyMat);
    fist.position.set(side * 0.12, -0.68, 0.02);
    p.add(fist);
    root.add(p);
  }
  return root;
}
var GummyCharacterRig = class {
  root = new THREE3.Group();
  modelPivot = new THREE3.Group();
  headPivot = null;
  armLPivot = null;
  armRPivot = null;
  legLPivot = null;
  legRPivot = null;
  bodyMat;
  suitGroup = new THREE3.Group();
  headSuitGroup = new THREE3.Group();
  weaponMount = new THREE3.Group();
  birdsPivot = new THREE3.Group();
  birdMeshes = [];
  birdAngle = 0;
  colorId;
  suitId;
  animPhase = 0;
  punchTimer = 0;
  punchDuration = 0.26;
  punchSide = 1;
  punchHeavy = false;
  throwTimer = 0;
  ragdollBlend = 0;
  // Per-arm spring-damper ragdoll inertia state
  armLRx = 0;
  armLRz = -0.14;
  armLVx = 0;
  armLVz = 0;
  armLStretch = 1;
  armLStretchVel = 0;
  armRRx = 0;
  armRRz = 0.14;
  armRVx = 0;
  armRVz = 0;
  armRStretch = 1;
  armRStretchVel = 0;
  constructor(colorId, suitId) {
    this.colorId = colorId;
    this.suitId = suitId;
    const cDef = getColorDef(colorId);
    this.bodyMat = new THREE3.MeshStandardMaterial({
      color: cDef.hex,
      roughness: 0.32,
      metalness: 0.04
    });
    this.root.add(this.modelPivot);
    const template = cachedGummyTemplate ?? createFallbackGummyModel();
    const clone = template.clone(true);
    clone.traverse((obj) => {
      if (obj.isMesh) {
        const mesh = obj;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const name = mesh.name.toLowerCase();
        if (name.includes("eye")) {
          mesh.material = new THREE3.MeshStandardMaterial({
            color: 16777215,
            emissive: 2236962,
            roughness: 0.18
          });
        } else {
          mesh.material = this.bodyMat;
        }
      }
    });
    this.modelPivot.add(clone);
    this.headPivot = clone.getObjectByName("HeadPivot") ?? null;
    this.armLPivot = clone.getObjectByName("ArmLPivot") ?? null;
    this.armRPivot = clone.getObjectByName("ArmRPivot") ?? null;
    this.legLPivot = clone.getObjectByName("LegLPivot") ?? null;
    this.legRPivot = clone.getObjectByName("LegRPivot") ?? null;
    this.modelPivot.add(this.suitGroup);
    if (this.headPivot) {
      this.headPivot.add(this.headSuitGroup);
    } else {
      this.modelPivot.add(this.headSuitGroup);
    }
    this.birdsPivot.position.set(0, 2.02, 0);
    this.root.add(this.birdsPivot);
    if (this.armRPivot) {
      this.weaponMount.position.set(0.12, -0.68, 0.12);
      this.armRPivot.add(this.weaponMount);
    } else {
      this.modelPivot.add(this.weaponMount);
    }
    this.buildBirdsPool();
    this.applyAppearance(colorId, suitId);
  }
  applyAppearance(colorId, suitId) {
    this.colorId = colorId;
    this.suitId = suitId;
    const cDef = getColorDef(colorId);
    this.bodyMat.color.setHex(cDef.hex);
    this.suitGroup.clear();
    this.headSuitGroup.clear();
    const makeMat = (hex, rough = 0.45) => new THREE3.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.05 });
    if (suitId === "frog") {
      const green = makeMat(3787082, 0.38);
      const cream = makeMat(14285213, 0.45);
      const white = makeMat(16777215, 0.2);
      const dark = makeMat(1120295, 0.2);
      const belly = new THREE3.Mesh(new THREE3.SphereGeometry(0.24, 14, 10), cream);
      belly.scale.set(1, 1.25, 0.5);
      belly.position.set(0, 0.84, 0.21);
      this.suitGroup.add(belly);
      for (const s of [-1, 1]) {
        const bump = new THREE3.Mesh(new THREE3.SphereGeometry(0.11, 12, 10), green);
        bump.position.set(s * 0.16, 0.52, 0.04);
        this.headSuitGroup.add(bump);
        const w = new THREE3.Mesh(new THREE3.SphereGeometry(0.075, 10, 8), white);
        w.position.set(s * 0.16, 0.54, 0.11);
        this.headSuitGroup.add(w);
        const p = new THREE3.Mesh(new THREE3.SphereGeometry(0.038, 8, 8), dark);
        p.position.set(s * 0.16, 0.54, 0.17);
        this.headSuitGroup.add(p);
      }
    } else if (suitId === "shark") {
      const sharkBlue = makeMat(4947624, 0.38);
      const bellyWhite = makeMat(15660796, 0.45);
      const fin = new THREE3.Mesh(new THREE3.ConeGeometry(0.15, 0.44, 4), sharkBlue);
      fin.rotation.set(-0.55, 0, 0);
      fin.scale.set(0.35, 1, 1.1);
      fin.position.set(0, 1, -0.34);
      this.suitGroup.add(fin);
      const hood = new THREE3.Mesh(new THREE3.TorusGeometry(0.3, 0.055, 10, 20), sharkBlue);
      hood.position.set(0, 0.26, 0.18);
      this.headSuitGroup.add(hood);
      for (let i = -2; i <= 2; i++) {
        const tooth = new THREE3.Mesh(new THREE3.ConeGeometry(0.032, 0.07, 4), bellyWhite);
        tooth.rotation.x = Math.PI;
        tooth.position.set(i * 0.07, 0.48, 0.22);
        this.headSuitGroup.add(tooth);
      }
    } else if (suitId === "panda") {
      const black = makeMat(2039849, 0.45);
      const white = makeMat(16317180, 0.42);
      const belly = new THREE3.Mesh(new THREE3.SphereGeometry(0.25, 14, 10), white);
      belly.scale.set(1.02, 1.2, 0.55);
      belly.position.set(0, 0.84, 0.2);
      this.suitGroup.add(belly);
      for (const s of [-1, 1]) {
        const ear = new THREE3.Mesh(new THREE3.SphereGeometry(0.1, 12, 10), black);
        ear.position.set(s * 0.24, 0.5, 0);
        this.headSuitGroup.add(ear);
        const patch = new THREE3.Mesh(new THREE3.SphereGeometry(0.09, 10, 8), black);
        patch.scale.set(1.1, 1.2, 0.35);
        patch.position.set(s * 0.125, 0.27, 0.245);
        this.headSuitGroup.add(patch);
      }
    } else if (suitId === "astronaut") {
      const white = makeMat(15857145, 0.32);
      const orange = makeMat(16739115, 0.35);
      const visor = new THREE3.MeshStandardMaterial({
        color: 3718648,
        roughness: 0.12,
        metalness: 0.5,
        transparent: true,
        opacity: 0.48
      });
      const pack = new THREE3.Mesh(new THREE3.BoxGeometry(0.42, 0.48, 0.22), white);
      pack.position.set(0, 0.94, -0.32);
      this.suitGroup.add(pack);
      const stripe = new THREE3.Mesh(new THREE3.BoxGeometry(0.44, 0.1, 0.24), orange);
      stripe.position.set(0, 0.94, -0.32);
      this.suitGroup.add(stripe);
      const helmet = new THREE3.Mesh(new THREE3.SphereGeometry(0.365, 18, 14), visor);
      helmet.position.set(0, 0.26, 0);
      this.headSuitGroup.add(helmet);
      const collar = new THREE3.Mesh(new THREE3.TorusGeometry(0.25, 0.055, 10, 18), orange);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.02, 0);
      this.headSuitGroup.add(collar);
    } else if (suitId === "robot") {
      const cardboard = makeMat(12948317, 0.72);
      const tape = makeMat(9067826, 0.65);
      const led = new THREE3.MeshStandardMaterial({
        color: 2282478,
        emissive: 2282478,
        emissiveIntensity: 0.8
      });
      const box = new THREE3.Mesh(new THREE3.BoxGeometry(0.72, 0.74, 0.58), cardboard);
      box.position.set(0, 0.88, 0);
      this.suitGroup.add(box);
      const panel = new THREE3.Mesh(new THREE3.BoxGeometry(0.4, 0.22, 0.04), tape);
      panel.position.set(0, 0.96, 0.3);
      this.suitGroup.add(panel);
      const hTop = new THREE3.Mesh(new THREE3.BoxGeometry(0.66, 0.14, 0.64), cardboard);
      hTop.position.set(0, 0.56, 0);
      this.headSuitGroup.add(hTop);
      const ant = new THREE3.Mesh(new THREE3.CylinderGeometry(0.02, 0.02, 0.26, 8), tape);
      ant.position.set(0, 0.72, 0);
      this.headSuitGroup.add(ant);
      const bulb = new THREE3.Mesh(new THREE3.SphereGeometry(0.065, 10, 8), led);
      bulb.position.set(0, 0.86, 0);
      this.headSuitGroup.add(bulb);
    }
  }
  setEquippedWeapon(def) {
    this.weaponMount.clear();
    if (!def) return;
    const mesh = buildWeaponMesh(def);
    mesh.scale.setScalar(0.85);
    if (def.category === "melee") {
      mesh.rotation.set(Math.PI * 0.38, 0, 0);
    }
    this.weaponMount.add(mesh);
  }
  buildBirdsPool() {
    const yellowMat = new THREE3.MeshStandardMaterial({
      color: 16769075,
      emissive: 6702080,
      roughness: 0.3
    });
    const beakMat = new THREE3.MeshStandardMaterial({ color: 16739072, roughness: 0.4 });
    for (let i = 0; i < 3; i++) {
      const bird = new THREE3.Group();
      const body = new THREE3.Mesh(new THREE3.SphereGeometry(0.085, 10, 8), yellowMat);
      body.scale.set(1, 0.85, 1.25);
      bird.add(body);
      const wingL = new THREE3.Mesh(new THREE3.BoxGeometry(0.16, 0.02, 0.08), yellowMat);
      wingL.position.set(-0.1, 0.02, 0);
      wingL.rotation.z = 0.3;
      bird.add(wingL);
      const wingR = new THREE3.Mesh(new THREE3.BoxGeometry(0.16, 0.02, 0.08), yellowMat);
      wingR.position.set(0.1, 0.02, 0);
      wingR.rotation.z = -0.3;
      bird.add(wingR);
      const beak = new THREE3.Mesh(new THREE3.ConeGeometry(0.03, 0.08, 6), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0, 0.12);
      bird.add(beak);
      bird.visible = false;
      this.birdsPivot.add(bird);
      this.birdMeshes.push(bird);
    }
  }
  triggerPunch(side, heavy = false) {
    this.punchDuration = heavy ? 0.34 : 0.25;
    this.punchTimer = this.punchDuration;
    this.punchSide = side;
    this.punchHeavy = heavy;
    const imp = heavy ? 11.5 : 8.5;
    if (side <= 0 || heavy) {
      this.armLVx -= imp;
      this.armLStretchVel += heavy ? 10.5 : 8;
    }
    if (side >= 0 || heavy) {
      this.armRVx -= imp;
      this.armRStretchVel += heavy ? 10.5 : 8;
    }
  }
  triggerThrow() {
    this.throwTimer = 0.28;
    this.armRVx -= 14;
    this.armRVz -= 4.5;
    this.armRStretchVel += 9.5;
  }
  triggerImpactRecoil(side, strength = 1) {
    const kick = 7.5 * strength;
    if (side <= 0) {
      this.armLVx += kick;
      this.armLStretchVel -= 6.5 * strength;
    }
    if (side >= 0) {
      this.armRVx += kick;
      this.armRStretchVel -= 6.5 * strength;
    }
  }
  updateAnimation(dt, speed, opts) {
    this.animPhase += dt * (2.5 + speed * 1.45);
    if (this.punchTimer > 0) this.punchTimer = Math.max(0, this.punchTimer - dt);
    if (this.throwTimer > 0) this.throwTimer = Math.max(0, this.throwTimer - dt);
    const velY = opts.velY ?? 0;
    const yawRate = Math.max(-10, Math.min(10, opts.yawRate ?? 0));
    const charge = opts.chargeRatio ?? 0;
    const grabTension = opts.grabTension ?? 0;
    const spinSpeed = 3.6 + opts.birdCount * 1.4 + opts.birdSpinBoost * 8;
    this.birdAngle += dt * spinSpeed;
    for (let i = 0; i < this.birdMeshes.length; i++) {
      const bird = this.birdMeshes[i];
      bird.visible = i < opts.birdCount;
      if (bird.visible) {
        const a = this.birdAngle + i * Math.PI * 2 / Math.max(1, opts.birdCount);
        const r = 0.42;
        bird.position.set(Math.cos(a) * r, Math.sin(this.birdAngle * 2.5 + i) * 0.07, Math.sin(a) * r);
        bird.rotation.y = -a;
      }
    }
    const targetRag = opts.isRagdoll ? 1 : 0;
    this.ragdollBlend += (targetRag - this.ragdollBlend) * Math.min(1, dt * 10);
    this.birdsPivot.position.set(0, 2.02 - 0.95 * this.ragdollBlend, -0.75 * this.ragdollBlend);
    const stepArmSpring = (val, vel, target, stiffness, damping) => {
      const acc = (target - val) * stiffness - vel * damping;
      const nextVel = vel + acc * dt;
      return [val + nextVel * dt, nextVel];
    };
    const applyArmScale = (pivot, stretch) => {
      if (!pivot) return;
      const s = Math.max(0.75, Math.min(2.05, stretch));
      const inv = 1 / Math.sqrt(s);
      pivot.scale.set(inv, s, inv);
    };
    if (this.ragdollBlend > 0.02) {
      const r = this.ragdollBlend;
      this.modelPivot.rotation.x = -Math.PI * 0.48 * r;
      this.modelPivot.position.y = 0.24 * r;
      const tLRx2 = (-1.15 + Math.sin(this.animPhase * 1.8) * 0.28) * r;
      const tLRz2 = (-0.85 + Math.cos(this.animPhase * 1.4) * 0.18) * r;
      const tRRx2 = (-0.95 + Math.cos(this.animPhase * 1.8) * 0.28) * r;
      const tRRz2 = (0.9 + Math.sin(this.animPhase * 1.4) * 0.18) * r;
      [this.armLRx, this.armLVx] = stepArmSpring(this.armLRx, this.armLVx, tLRx2, 42, 4.5);
      [this.armLRz, this.armLVz] = stepArmSpring(this.armLRz, this.armLVz, tLRz2, 42, 4.5);
      [this.armRRx, this.armRVx] = stepArmSpring(this.armRRx, this.armRVx, tRRx2, 42, 4.5);
      [this.armRRz, this.armRVz] = stepArmSpring(this.armRRz, this.armRVz, tRRz2, 42, 4.5);
      [this.armLStretch, this.armLStretchVel] = stepArmSpring(this.armLStretch, this.armLStretchVel, 1.05, 50, 6);
      [this.armRStretch, this.armRStretchVel] = stepArmSpring(this.armRStretch, this.armRStretchVel, 1.05, 50, 6);
      if (this.armLPivot) {
        this.armLPivot.rotation.x = this.armLRx;
        this.armLPivot.rotation.z = this.armLRz;
        applyArmScale(this.armLPivot, this.armLStretch);
      }
      if (this.armRPivot) {
        this.armRPivot.rotation.x = this.armRRx;
        this.armRPivot.rotation.z = this.armRRz;
        applyArmScale(this.armRPivot, this.armRStretch);
      }
      if (this.legLPivot) this.legLPivot.rotation.x = 0.35 * r;
      if (this.legRPivot) this.legRPivot.rotation.x = -0.25 * r;
      if (this.headPivot) this.headPivot.rotation.z = Math.sin(this.animPhase * 2) * 0.25 * r;
      return;
    }
    this.modelPivot.rotation.x = 0;
    const crouchOffset = opts.crouching ? -0.25 : 0;
    const bounce = opts.isCelebrating ? Math.abs(Math.sin(this.animPhase * 1.8)) * 0.42 : Math.min(1, speed / 6) * Math.abs(Math.sin(this.animPhase)) * 0.09;
    this.modelPivot.position.y = crouchOffset + bounce;
    this.modelPivot.scale.y = opts.crouching ? 0.78 : 1;
    const swing = Math.min(1, speed / 5.5) * Math.sin(this.animPhase) * 0.75;
    if (this.legLPivot) this.legLPivot.rotation.x = swing;
    if (this.legRPivot) this.legRPivot.rotation.x = -swing;
    const airRaise = Math.max(-0.55, Math.min(1.15, -velY * 0.075));
    const turnWhip = yawRate * 0.09;
    let tLRx = -swing * 0.95 - airRaise;
    let tLRz = -0.16 - Math.abs(airRaise) * 0.25 - turnWhip;
    let tRRx = swing * 0.95 - airRaise;
    let tRRz = 0.16 + Math.abs(airRaise) * 0.25 - turnWhip;
    let tLStretch = 1 + Math.min(0.14, speed * 0.015);
    let tRStretch = 1 + Math.min(0.14, speed * 0.015);
    if (opts.isCelebrating) {
      tLRx = -2.6 + Math.sin(this.animPhase * 3) * 0.28;
      tLRz = -0.38;
      tRRx = -2.6 - Math.sin(this.animPhase * 3) * 0.28;
      tRRz = 0.38;
      tLStretch = 1.15;
      tRStretch = 1.15;
    } else if (opts.isGrabbing) {
      const wobble = Math.sin(this.animPhase * 5.2) * (0.06 + grabTension * 0.12);
      tLRx = -1.52 + wobble;
      tLRz = 0.26;
      tRRx = -1.52 - wobble;
      tRRz = -0.26;
      tLStretch = 1.32 + grabTension * 0.32;
      tRStretch = 1.32 + grabTension * 0.32;
    } else {
      if (charge > 0.01) {
        const trem = Math.sin(this.animPhase * 12) * 0.06 * charge;
        tLRx = 0.55 * charge + trem;
        tRRx = 0.72 * charge - trem;
        tLRz = -0.35 * charge;
        tRRz = 0.35 * charge;
        tLStretch = 1 - 0.12 * charge;
        tRStretch = 1 - 0.14 * charge;
      }
      if (this.punchTimer > 0) {
        const u = 1 - this.punchTimer / this.punchDuration;
        let pCurve = 0;
        if (u < 0.16) {
          pCurve = -(u / 0.16) * 0.28;
        } else if (u < 0.48) {
          const k = (u - 0.16) / 0.32;
          pCurve = -0.28 + Math.sin(k * Math.PI * 0.5) * 1.48;
        } else {
          const k = (u - 0.48) / 0.52;
          pCurve = 1.2 * (1 - k) * Math.cos(k * Math.PI * 0.65);
        }
        const reach = this.punchHeavy ? 1.85 : 1.55;
        const stretchAdd = Math.max(0, pCurve) * (this.punchHeavy ? 0.68 : 0.48);
        if (this.punchSide < 0 || this.punchHeavy) {
          tLRx -= pCurve * reach;
          tLRz += Math.max(0, pCurve) * 0.22;
          tLStretch += stretchAdd;
        }
        if (this.punchSide >= 0 || this.punchHeavy) {
          tRRx -= pCurve * reach;
          tRRz -= Math.max(0, pCurve) * 0.22;
          tRStretch += stretchAdd;
        }
      }
      if (this.throwTimer > 0) {
        const u = 1 - this.throwTimer / 0.28;
        const whip = u < 0.25 ? -1.4 * (u / 0.25) : -1.4 + Math.sin((u - 0.25) / 0.75 * Math.PI) * 3.1;
        tRRx = -1.6 + whip * 0.75;
        tRRz = -0.18;
        tRStretch = 1.42;
      }
    }
    const stiff = opts.isGrabbing ? 110 : 88;
    const damp = opts.isGrabbing ? 11.5 : 8.5;
    [this.armLRx, this.armLVx] = stepArmSpring(this.armLRx, this.armLVx, tLRx, stiff, damp);
    [this.armLRz, this.armLVz] = stepArmSpring(this.armLRz, this.armLVz, tLRz, stiff, damp);
    [this.armRRx, this.armRVx] = stepArmSpring(this.armRRx, this.armRVx, tRRx, stiff, damp);
    [this.armRRz, this.armRVz] = stepArmSpring(this.armRRz, this.armRVz, tRRz, stiff, damp);
    [this.armLStretch, this.armLStretchVel] = stepArmSpring(this.armLStretch, this.armLStretchVel, tLStretch, 120, 10.5);
    [this.armRStretch, this.armRStretchVel] = stepArmSpring(this.armRStretch, this.armRStretchVel, tRStretch, 120, 10.5);
    if (this.armLPivot) {
      this.armLPivot.rotation.x = this.armLRx;
      this.armLPivot.rotation.z = this.armLRz;
      applyArmScale(this.armLPivot, this.armLStretch);
    }
    if (this.armRPivot) {
      this.armRPivot.rotation.x = this.armRRx;
      this.armRPivot.rotation.z = this.armRRz;
      applyArmScale(this.armRPivot, this.armRStretch);
    }
    if (this.headPivot) {
      this.headPivot.rotation.z = Math.sin(this.animPhase * 0.5) * 0.05 + turnWhip * 0.2;
    }
  }
};
var FPSArmsRig = class {
  root = new THREE3.Group();
  armL = new THREE3.Group();
  armR = new THREE3.Group();
  elbowL = new THREE3.Group();
  elbowR = new THREE3.Group();
  sleeveL;
  sleeveR;
  forearmL;
  forearmR;
  fistL = new THREE3.Group();
  fistR = new THREE3.Group();
  weaponAnchor = new THREE3.Group();
  skinMat;
  sleeveMat;
  cuffMat;
  // Primary shoulder look & movement spring
  swayX = 0;
  swayY = 0;
  swayZ = 0;
  swayVelX = 0;
  swayVelY = 0;
  swayVelZ = 0;
  // Secondary forearm/elbow whip spring (gives gummy follow-through lag!)
  elbowLagLX = 0;
  elbowLagLY = 0;
  elbowVelLX = 0;
  elbowVelLY = 0;
  elbowLagRX = 0;
  elbowLagRY = 0;
  elbowVelRX = 0;
  elbowVelRY = 0;
  // Per-arm elastic stretch spring
  stretchL = 1;
  stretchVelL = 0;
  stretchR = 1;
  stretchVelR = 0;
  bobPhase = 0;
  time = 0;
  // Action timers & states
  punchL = 0;
  punchLDur = 0.28;
  punchR = 0;
  punchRDur = 0.28;
  punchHeavy = false;
  meleeSwingTimer = 0;
  meleeSwingDur = 0.32;
  meleeSwingSign = 1;
  throwWhipTimer = 0;
  throwWhipDur = 0.3;
  grabThrowTimer = 0;
  grabThrowDur = 0.28;
  impactBounceL = 0;
  impactBounceR = 0;
  chargeAmt = 0;
  recoil = 0;
  grabStretch = 0;
  constructor(colorId, suitId) {
    this.skinMat = new THREE3.MeshStandardMaterial({ roughness: 0.3, metalness: 0.04 });
    this.sleeveMat = new THREE3.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05 });
    this.cuffMat = new THREE3.MeshStandardMaterial({ roughness: 0.35, metalness: 0.06 });
    this.buildArticulatedArm(this.armL, this.elbowL, this.fistL, -1);
    this.buildArticulatedArm(this.armR, this.elbowR, this.fistR, 1);
    this.armL.position.set(-0.46, -0.35, -0.44);
    this.armR.position.set(0.46, -0.35, -0.44);
    this.root.add(this.armL, this.armR);
    this.weaponAnchor.position.set(0, 0.02, -0.14);
    this.fistR.add(this.weaponAnchor);
    this.applyAppearance(colorId, suitId);
  }
  buildArticulatedArm(shoulder, elbow, fistGroup, side) {
    const sleeve = new THREE3.Mesh(new THREE3.CylinderGeometry(0.084, 0.066, 0.44, 14), this.sleeveMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(0, 0, -0.2);
    shoulder.add(sleeve);
    const cuff = new THREE3.Mesh(new THREE3.CylinderGeometry(0.072, 0.072, 0.055, 14), this.cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, -0.42);
    shoulder.add(cuff);
    elbow.position.set(0, 0, -0.43);
    shoulder.add(elbow);
    const forearm = new THREE3.Mesh(new THREE3.CylinderGeometry(0.064, 0.056, 0.24, 14), this.skinMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, 0, -0.11);
    elbow.add(forearm);
    fistGroup.position.set(0, 0, -0.24);
    elbow.add(fistGroup);
    const fist = new THREE3.Mesh(new THREE3.SphereGeometry(0.102, 16, 12), this.skinMat);
    fist.scale.set(0.95, 0.92, 1.1);
    fistGroup.add(fist);
    const thumb = new THREE3.Mesh(new THREE3.SphereGeometry(0.046, 10, 8), this.skinMat);
    thumb.position.set(-side * 0.082, 0.044, 0.028);
    fistGroup.add(thumb);
    if (side < 0) {
      this.sleeveL = sleeve;
      this.forearmL = forearm;
    } else {
      this.sleeveR = sleeve;
      this.forearmR = forearm;
    }
  }
  applyAppearance(colorId, suitId) {
    const cDef = getColorDef(colorId);
    const sDef = getSuitDef(suitId);
    this.skinMat.color.setHex(cDef.hex);
    this.sleeveMat.color.setHex(sDef.sleeveColor ?? cDef.hex);
    this.cuffMat.color.setHex(sDef.cuffColor);
  }
  setWeapon(def) {
    this.weaponAnchor.clear();
    if (!def) return;
    const mesh = buildWeaponMesh(def);
    mesh.scale.setScalar(0.84);
    if (def.category === "melee") {
      mesh.rotation.set(-0.32, 0, 0.18);
      mesh.position.set(-0.02, -0.02, -0.04);
    } else {
      mesh.position.set(-0.05, 0.05, -0.08);
    }
    this.weaponAnchor.add(mesh);
  }
  addLookInertia(dx, dy) {
    const ix = Math.max(-0.26, Math.min(0.26, -dx * 24e-4));
    const iy = Math.max(-0.22, Math.min(0.22, dy * 22e-4));
    this.swayVelX += ix;
    this.swayVelY += iy;
    this.elbowVelLX += ix * 1.45;
    this.elbowVelLY += iy * 1.35;
    this.elbowVelRX += ix * 1.45;
    this.elbowVelRY += iy * 1.35;
  }
  triggerLandingBounce(impactSpeed) {
    const k = Math.min(1, Math.abs(impactSpeed) / 14);
    this.swayVelY -= 1.45 * k;
    this.elbowVelLY -= 2.2 * k;
    this.elbowVelRY -= 2.2 * k;
  }
  triggerPunch(side, opts) {
    const heavy = Boolean(opts?.heavy);
    const meleeSwing = Boolean(opts?.meleeSwing);
    this.punchHeavy = heavy;
    if (meleeSwing) {
      this.meleeSwingDur = 0.31;
      this.meleeSwingTimer = this.meleeSwingDur;
      this.meleeSwingSign *= -1;
      this.stretchVelR += 11.5;
      this.elbowVelRX += this.meleeSwingSign * 3.8;
      this.elbowVelRY -= 2.4;
      return;
    }
    const dur = heavy ? 0.34 : 0.26;
    if (side === "left" || side === "both") {
      this.punchLDur = dur;
      this.punchL = dur;
      this.stretchVelL += heavy ? 15 : 11;
      this.elbowVelLX += 2.2;
    }
    if (side === "right" || side === "both") {
      this.punchRDur = dur;
      this.punchR = dur;
      this.stretchVelR += heavy ? 15 : 11;
      this.elbowVelRX -= 2.2;
    }
  }
  triggerImpactBounce(side, strength = 1) {
    const s = Math.max(0.4, Math.min(1.6, strength));
    if (side === "left" || side === "both") {
      this.impactBounceL = Math.min(1.2, this.impactBounceL + 0.85 * s);
      this.stretchVelL -= 9.5 * s;
      this.elbowVelLY += 2.6 * s;
    }
    if (side === "right" || side === "both") {
      this.impactBounceR = Math.min(1.2, this.impactBounceR + 0.85 * s);
      this.stretchVelR -= 9.5 * s;
      this.elbowVelRY += 2.6 * s;
    }
    this.swayVelZ += 1.2 * s;
  }
  triggerThrowWhip() {
    this.throwWhipDur = 0.28;
    this.throwWhipTimer = this.throwWhipDur;
    this.stretchVelR += 13.5;
    this.elbowVelRY -= 4.2;
    this.elbowVelRX -= 2.6;
  }
  triggerGrabThrow() {
    this.grabThrowDur = 0.28;
    this.grabThrowTimer = this.grabThrowDur;
    this.stretchVelL += 13;
    this.stretchVelR += 13;
    this.swayVelZ -= 1.6;
  }
  triggerRecoil() {
    this.recoil = 1;
    this.swayVelZ += 1.35;
    this.elbowVelRY += 2.1;
  }
  evalPunchCurve(timer, dur) {
    if (timer <= 0 || dur <= 0) return 0;
    const u = 1 - timer / dur;
    if (u < 0.12) {
      return -(u / 0.12) * 0.22;
    }
    if (u < 0.4) {
      const k2 = (u - 0.12) / 0.28;
      return -0.22 + Math.sin(k2 * Math.PI * 0.5) * 1.38;
    }
    const k = (u - 0.4) / 0.6;
    return 1.16 * (1 - k) * Math.cos(k * Math.PI * 0.68);
  }
  update(dt, input) {
    this.time += dt;
    const targetSwayX = Math.max(-0.065, Math.min(0.065, -input.strafeSpeed * 75e-4));
    const targetSwayY = Math.max(-0.075, Math.min(0.055, -input.velY * 68e-4));
    const targetSwayZ = Math.max(-0.04, Math.min(0.05, input.fwdSpeed * 45e-4));
    const stiffness = input.hasWeapon && !input.isMeleeWeapon ? 140 : 112;
    const damping = input.hasWeapon && !input.isMeleeWeapon ? 15.5 : 12.2;
    this.swayVelX += ((targetSwayX - this.swayX) * stiffness - this.swayVelX * damping) * dt;
    this.swayVelY += ((targetSwayY - this.swayY) * stiffness - this.swayVelY * damping) * dt;
    this.swayVelZ += ((targetSwayZ - this.swayZ) * stiffness - this.swayVelZ * damping) * dt;
    this.swayX = Math.max(-0.13, Math.min(0.13, this.swayX + this.swayVelX * dt));
    this.swayY = Math.max(-0.12, Math.min(0.11, this.swayY + this.swayVelY * dt));
    this.swayZ = Math.max(-0.12, Math.min(0.12, this.swayZ + this.swayVelZ * dt));
    const eStiff = 82;
    const eDamp = 9;
    this.elbowVelLX += (-this.elbowLagLX * eStiff - this.elbowVelLX * eDamp) * dt;
    this.elbowVelLY += (-this.elbowLagLY * eStiff - this.elbowVelLY * eDamp) * dt;
    this.elbowLagLX = Math.max(-0.32, Math.min(0.32, this.elbowLagLX + this.elbowVelLX * dt));
    this.elbowLagLY = Math.max(-0.28, Math.min(0.28, this.elbowLagLY + this.elbowVelLY * dt));
    this.elbowVelRX += (-this.elbowLagRX * eStiff - this.elbowVelRX * eDamp) * dt;
    this.elbowVelRY += (-this.elbowLagRY * eStiff - this.elbowVelRY * eDamp) * dt;
    this.elbowLagRX = Math.max(-0.32, Math.min(0.32, this.elbowLagRX + this.elbowVelRX * dt));
    this.elbowLagRY = Math.max(-0.28, Math.min(0.28, this.elbowLagRY + this.elbowVelRY * dt));
    this.bobPhase += dt * (input.sprinting ? 12.5 : 8.2);
    const bobAmp = Math.min(1, input.moveSpeed / 6.5) * (input.sprinting ? 0.044 : 0.024);
    const bobX = Math.cos(this.bobPhase) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp;
    if (this.punchL > 0) this.punchL = Math.max(0, this.punchL - dt);
    if (this.punchR > 0) this.punchR = Math.max(0, this.punchR - dt);
    if (this.meleeSwingTimer > 0) this.meleeSwingTimer = Math.max(0, this.meleeSwingTimer - dt);
    if (this.throwWhipTimer > 0) this.throwWhipTimer = Math.max(0, this.throwWhipTimer - dt);
    if (this.grabThrowTimer > 0) this.grabThrowTimer = Math.max(0, this.grabThrowTimer - dt);
    if (this.impactBounceL > 0) this.impactBounceL = Math.max(0, this.impactBounceL - dt * 6.5);
    if (this.impactBounceR > 0) this.impactBounceR = Math.max(0, this.impactBounceR - dt * 6.5);
    this.recoil = Math.max(0, this.recoil - dt * 7.2);
    this.chargeAmt += (input.chargeRatio - this.chargeAmt) * Math.min(1, dt * 16);
    this.grabStretch += ((input.grabbing ? 1 : 0) - this.grabStretch) * Math.min(1, dt * 14);
    const pL = this.evalPunchCurve(this.punchL, this.punchLDur);
    const pR = this.evalPunchCurve(this.punchR, this.punchRDur);
    const gt = this.grabThrowTimer > 0 ? Math.sin(this.grabThrowTimer / this.grabThrowDur * Math.PI) : 0;
    let mReach = 0;
    let mArcX = 0;
    let mArcY = 0;
    let mPitch = 0;
    let mRoll = 0;
    if (this.meleeSwingTimer > 0) {
      const u = 1 - this.meleeSwingTimer / this.meleeSwingDur;
      if (u < 0.18) {
        const k = u / 0.18;
        mReach = -0.14 * k;
        mArcX = 0.14 * k * this.meleeSwingSign;
        mArcY = 0.16 * k;
        mPitch = 0.52 * k;
        mRoll = -0.35 * k * this.meleeSwingSign;
      } else if (u < 0.55) {
        const k = (u - 0.18) / 0.37;
        const s = Math.sin(k * Math.PI * 0.5);
        mReach = -0.14 + s * 0.62;
        mArcX = (0.14 - s * 0.42) * this.meleeSwingSign;
        mArcY = 0.16 - s * 0.22;
        mPitch = 0.52 - s * 1.72;
        mRoll = (-0.35 + s * 0.95) * this.meleeSwingSign;
      } else {
        const k = (u - 0.55) / 0.45;
        const e = (1 - k) * Math.cos(k * Math.PI * 0.55);
        mReach = 0.48 * e;
        mArcX = -0.28 * e * this.meleeSwingSign;
        mArcY = -0.06 * e;
        mPitch = -1.2 * e;
        mRoll = 0.6 * e * this.meleeSwingSign;
      }
    }
    let tReach = 0;
    let tArcY = 0;
    let tArcX = 0;
    let tPitch = 0;
    if (this.throwWhipTimer > 0) {
      const u = 1 - this.throwWhipTimer / this.throwWhipDur;
      if (u < 0.2) {
        const k = u / 0.2;
        tReach = -0.18 * k;
        tArcY = 0.2 * k;
        tPitch = 0.65 * k;
      } else {
        const k = (u - 0.2) / 0.8;
        const snap = Math.sin(k * Math.PI);
        tReach = snap * 0.56;
        tArcX = -snap * 0.16;
        tArcY = 0.2 * (1 - k) - snap * 0.08;
        tPitch = -snap * 0.85;
      }
    }
    const chargeShakeX = this.chargeAmt > 0.05 ? Math.sin(this.time * 42) * 0.016 * this.chargeAmt : 0;
    const chargeShakeY = this.chargeAmt > 0.05 ? Math.cos(this.time * 37) * 0.014 * this.chargeAmt : 0;
    const grabVibX = this.grabStretch > 0.05 ? Math.sin(this.time * 28) * (8e-3 + input.grabTension * 0.016) * this.grabStretch : 0;
    const grabVibY = this.grabStretch > 0.05 ? Math.cos(this.time * 24) * (6e-3 + input.grabTension * 0.012) * this.grabStretch : 0;
    const gPullX = Math.max(-0.18, Math.min(0.18, input.grabPullX)) * this.grabStretch;
    const gPullY = Math.max(-0.14, Math.min(0.14, input.grabPullY)) * this.grabStretch;
    const targetStretchL = 1 + Math.max(0, pL) * (this.punchHeavy ? 0.82 : 0.56) + this.grabStretch * (0.48 + input.grabTension * 0.35) + gt * 0.52 - this.chargeAmt * 0.18;
    const targetStretchR = 1 + Math.max(0, pR) * (this.punchHeavy ? 0.82 : 0.56) + Math.max(0, mReach) * 0.95 + Math.max(0, tReach) * 0.85 + this.grabStretch * (0.48 + input.grabTension * 0.35) + gt * 0.52 - this.chargeAmt * 0.2;
    const strStiff = 155;
    const strDamp = 12.5;
    this.stretchVelL += ((targetStretchL - this.stretchL) * strStiff - this.stretchVelL * strDamp) * dt;
    this.stretchL = Math.max(0.72, Math.min(2.25, this.stretchL + this.stretchVelL * dt));
    this.stretchVelR += ((targetStretchR - this.stretchR) * strStiff - this.stretchVelR * strDamp) * dt;
    this.stretchR = Math.max(0.72, Math.min(2.25, this.stretchR + this.stretchVelR * dt));
    const applyElasticSegments = (sleeve, forearm, elbow, fist, stretch, impactSquash) => {
      const upperS = 1 + (stretch - 1) * 0.42;
      const upperInv = 1 / Math.sqrt(upperS);
      sleeve.scale.set(upperInv, upperS, upperInv);
      const foreS = 1 + (stretch - 1) * 0.95;
      const foreInv = 1 / Math.sqrt(foreS);
      forearm.scale.set(foreInv, foreS, foreInv);
      forearm.position.z = -0.11 * foreS;
      elbow.position.z = -0.43 - (upperS - 1) * 0.2;
      fist.position.z = -0.24 * foreS;
      const fSquash = 1 - impactSquash * 0.18;
      const fBulge = 1 + impactSquash * 0.14;
      fist.scale.set(fBulge, fBulge, fSquash);
    };
    applyElasticSegments(this.sleeveL, this.forearmL, this.elbowL, this.fistL, this.stretchL, this.impactBounceL);
    applyElasticSegments(this.sleeveR, this.forearmR, this.elbowR, this.fistR, this.stretchR, this.impactBounceR);
    const leftX = Math.min(
      -0.16,
      -0.46 + this.swayX + bobX + this.grabStretch * 0.13 + gPullX * 0.5 + grabVibX + pL * 0.19 - this.chargeAmt * 0.06 + chargeShakeX
    );
    const leftY = Math.min(
      -0.12,
      -0.35 + this.swayY - bobY + pL * 0.09 + gPullY * 0.4 + grabVibY + chargeShakeY - this.chargeAmt * 0.03
    );
    const leftZ = -0.43 + this.swayZ - pL * (this.punchHeavy ? 0.56 : 0.46) - this.grabStretch * (0.32 + input.grabTension * 0.14) - gt * 0.36 + this.chargeAmt * 0.16 + this.impactBounceL * 0.12;
    this.armL.position.set(leftX, leftY, leftZ);
    this.armL.rotation.set(
      pL * 0.18 + this.swayY * 1.15 + gPullY * 0.8 + gt * 0.18,
      -this.swayX * 1.2 - this.grabStretch * 0.26 - gPullX * 0.9 - pL * 0.22,
      -0.08 + bobX * 1.4 - input.strafeSpeed * 0.015
    );
    this.elbowL.rotation.set(
      this.elbowLagLY * 0.85 + pL * 0.12,
      this.elbowLagLX * 0.95 - pL * 0.15,
      -this.elbowLagLX * 0.4
    );
    const rightBaseX = input.hasWeapon && !input.isMeleeWeapon ? 0.44 : 0.46;
    const rightX = Math.max(
      0.16,
      rightBaseX + this.swayX + bobX - this.grabStretch * 0.13 + gPullX * 0.5 - grabVibX - pR * 0.19 + mArcX * 0.65 + tArcX + this.chargeAmt * 0.07 - chargeShakeX
    );
    const rightY = Math.min(
      -0.1,
      -0.35 + this.swayY - bobY + pR * 0.09 + mArcY + tArcY + gPullY * 0.4 - grabVibY + this.recoil * 0.055 - chargeShakeY - this.chargeAmt * 0.03
    );
    const rightZ = -0.43 + this.swayZ - pR * (this.punchHeavy ? 0.56 : 0.46) - mReach * 0.52 - tReach * 0.54 - this.grabStretch * (0.32 + input.grabTension * 0.14) - gt * 0.36 + this.chargeAmt * 0.2 + this.recoil * 0.13 + this.impactBounceR * 0.12;
    this.armR.position.set(rightX, rightY, rightZ);
    this.armR.rotation.set(
      (input.hasWeapon && !input.isMeleeWeapon ? 0.05 : 0) + pR * 0.18 + mPitch + tPitch + this.recoil * 0.32 + this.swayY * 1.15 + gPullY * 0.8 + gt * 0.18,
      -this.swayX * 1.2 + this.grabStretch * 0.26 - gPullX * 0.9 + pR * 0.22 - mArcX * 1.15,
      0.08 + bobX * 1.4 + mRoll - input.strafeSpeed * 0.015
    );
    this.elbowR.rotation.set(
      this.elbowLagRY * 0.85 + pR * 0.12 + mPitch * 0.28 + tPitch * 0.35,
      this.elbowLagRX * 0.95 + pR * 0.15,
      -this.elbowLagRX * 0.4 + mRoll * 0.35
    );
  }
};

// src/engine.ts
var TUTORIAL_STEPS = [
  "Paso 1/6: Mu\xE9vete con WASD y mira alrededor con el rat\xF3n (haz clic en la pantalla).",
  "Paso 2/6: Salta con ESPACIO, corre con SHIFT o ag\xE1chate con C / CTRL.",
  "Paso 3/6: Golpea al rival con CLIC IZQUIERDO o mant\xE9n CLIC DERECHO para un golpe cargado.",
  "Paso 4/6: Ac\xE9rcate a un rival y pulsa CLIC DERECHO para agarrarlo y lanzarlo.",
  "Paso 5/6: Recoge un arma con E, \xFAsala con CLIC IZQUIERDO o l\xE1nzala a su cara con G.",
  "Paso 6/6: \xA1Te han noqueado! Machaca ESPACIO r\xE1pidamente para levantarte antes de que llegue a 0."
];
var GameEngine = class {
  canvas;
  renderer;
  scene;
  mainCamera;
  audio;
  settings;
  lobby;
  screen = "title";
  previousScreenBeforeModal = "title";
  pointerLocked = false;
  scoreboardOpen = false;
  sunLight;
  hemiLight;
  arena = null;
  titleGroup = new THREE4.Group();
  lobbyPreviewGroup = new THREE4.Group();
  podiumGroup = new THREE4.Group();
  worldGroup = new THREE4.Group();
  lobbyPreviewRig = null;
  lobbyPreviewYaw = 0.25;
  lobbyShowCharacter3D = false;
  arenaPreviews = {};
  titleFighters = [];
  podiumRigs = [];
  // Captain Team Color Draft state
  teamDraft = {
    active: false,
    timeRemaining: 0,
    maxTime: 15,
    captains: []
  };
  teamDraftBotTimer = 0;
  teamDraftEmitAccum = 0;
  fighters = [];
  pickups = [];
  projectiles = [];
  particles = [];
  killfeed = [];
  nextId = 1;
  keys = /* @__PURE__ */ new Set();
  mouseLeftDown = false;
  mouseRightDown = false;
  elapsed = 0;
  hitstopTimer = 0;
  weaponSpawnTimer = 0;
  matchTimeRemaining = 300;
  suddenDeath = false;
  // Tutorial state
  tutorialStep = 0;
  tutorialDone = false;
  tutorialMoveDist = 0;
  // Callbacks
  onScreenChange;
  onHudUpdate;
  onTeamDraftUpdate;
  hudEmitAccum = 0;
  lastResultsStats = [];
  winnerText = "";
  constructor(canvas, settings, lobby, audio) {
    this.canvas = canvas;
    this.settings = settings;
    this.lobby = lobby;
    this.audio = audio;
    this.renderer = new THREE4.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE4.SRGBColorSpace;
    this.renderer.toneMapping = THREE4.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE4.PCFShadowMap;
    this.scene = new THREE4.Scene();
    this.scene.background = new THREE4.Color(1448762);
    this.scene.fog = new THREE4.Fog(1975632, 38, 125);
    this.mainCamera = new THREE4.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 220);
    this.hemiLight = new THREE4.HemisphereLight(15660799, 3879008, 1.5);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE4.DirectionalLight(16775142, 2.4);
    this.sunLight.position.set(18, 32, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
    this.scene.add(this.worldGroup);
    this.scene.add(this.titleGroup);
    this.scene.add(this.lobbyPreviewGroup);
    this.scene.add(this.podiumGroup);
    this.applyGraphicsQuality();
    this.resize();
    this.bindInputs();
  }
  async init() {
    await Promise.all([preloadCharacterModel(), preloadArenaAssets()]);
    this.generateArenaPreviews();
    this.setupTitleScene();
    this.setupLobbyPreviewScene();
    this.setScreen("title");
  }
  generateArenaPreviews() {
    const width = 480;
    const height = 270;
    let rt = null;
    try {
      rt = new THREE4.WebGLRenderTarget(width, height, {
        minFilter: THREE4.LinearFilter,
        magFilter: THREE4.LinearFilter,
        format: THREE4.RGBAFormat,
        type: THREE4.UnsignedByteType
      });
      const prevTarget = this.renderer.getRenderTarget();
      const prevShadow = this.renderer.shadowMap.enabled;
      this.renderer.shadowMap.enabled = false;
      const cam = new THREE4.PerspectiveCamera(48, width / height, 0.2, 220);
      const angles = {
        space: { pos: [21, 13.5, 24], look: [0, 0.8, 0] },
        dojo: { pos: [21, 12.5, 23], look: [0, 1.4, 0] },
        blocks: { pos: [23, 14.5, 24], look: [0, 1.8, 0] },
        volcano: { pos: [22, 13, 24], look: [0, 0.4, 0] }
      };
      const pixels = new Uint8Array(width * height * 4);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      const srgbLut = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        const lin = i / 255;
        const mapped = lin <= 31308e-7 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
        srgbLut[i] = Math.max(0, Math.min(255, Math.round(mapped * 255)));
      }
      for (const meta of ARENAS) {
        const tempScene = new THREE4.Scene();
        tempScene.background = new THREE4.Color(meta.skyColor);
        tempScene.fog = new THREE4.Fog(meta.fogColor, 36, 125);
        tempScene.add(new THREE4.HemisphereLight(15988991, 3879008, 1.45));
        const dir = new THREE4.DirectionalLight(16775142, 2);
        dir.position.set(18, 30, 16);
        tempScene.add(dir);
        const built = buildArena(meta.id);
        tempScene.add(built.group);
        const a = angles[meta.id];
        cam.position.set(a.pos[0], a.pos[1], a.pos[2]);
        cam.lookAt(a.look[0], a.look[1], a.look[2]);
        this.renderer.setRenderTarget(rt);
        this.renderer.setViewport(0, 0, width, height);
        this.renderer.setScissorTest(false);
        this.renderer.clear();
        this.renderer.render(tempScene, cam);
        if (ctx) {
          this.renderer.readRenderTargetPixels(rt, 0, 0, width, height, pixels);
          const img = ctx.createImageData(width, height);
          const dst = img.data;
          for (let y = 0; y < height; y++) {
            const srcRow = (height - 1 - y) * width * 4;
            const dstRow = y * width * 4;
            for (let x = 0; x < width * 4; x += 4) {
              dst[dstRow + x] = srgbLut[pixels[srcRow + x]];
              dst[dstRow + x + 1] = srgbLut[pixels[srcRow + x + 1]];
              dst[dstRow + x + 2] = srgbLut[pixels[srcRow + x + 2]];
              dst[dstRow + x + 3] = 255;
            }
          }
          ctx.putImageData(img, 0, 0);
          this.arenaPreviews[meta.id] = canvas.toDataURL("image/jpeg", 0.88);
        }
      }
      this.renderer.setRenderTarget(prevTarget);
      this.renderer.shadowMap.enabled = prevShadow;
      this.resize();
    } catch {
    } finally {
      rt?.dispose();
    }
  }
  applyGraphicsQuality() {
    const q = this.settings.graphicsQuality;
    const maxDpr = q === "low" ? 1 : q === "medium" ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = q !== "low";
    const mapRes = q === "high" ? 2048 : 1024;
    if (this.sunLight.shadow.mapSize.x !== mapRes) {
      this.sunLight.shadow.mapSize.set(mapRes, mapRes);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }
  resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.mainCamera.aspect = w / h;
    this.mainCamera.updateProjectionMatrix();
    for (const f of this.fighters) {
      if (f.camera) {
        f.camera.aspect = w / h;
        f.camera.updateProjectionMatrix();
      }
    }
  }
  bindInputs() {
    window.addEventListener("keydown", (e) => {
      if (e.code === "Tab" && this.screen === "playing") {
        e.preventDefault();
        this.scoreboardOpen = true;
        return;
      }
      if (e.code === "Escape") {
        if (this.screen === "playing") {
          this.pauseGame();
        } else if (this.screen === "paused") {
          this.resumeGame();
        }
        return;
      }
      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);
      if (this.screen === "playing" && !wasDown) {
        if (e.code === "KeyL" && this.lobby.mode !== "local") {
          this.togglePointerLock();
          return;
        }
        const p0 = this.getHumanPlayer(0);
        if (p0) {
          if (p0.isDead) {
            if (e.code === "Space" && p0.deathGraceTimer <= 0 && p0.lives > 0 && this.lobby.rules.respawnMode === "manual") {
              e.preventDefault();
              this.manualRevivePlayer(0);
            }
          } else if (p0.isKnockedOut) {
            this.handleKnockoutMash(p0);
          } else {
            if (e.code === "KeyE") this.tryPickupWeapon(p0);
            if (e.code === "KeyG") this.tryThrowWeapon(p0);
            if (e.code === "KeyJ") this.triggerPrimaryAttack(p0);
            if (e.code === "KeyK") this.triggerSecondaryAction(p0);
          }
        }
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
      if (e.code === "Tab") this.scoreboardOpen = false;
      if (e.code === "KeyK" && this.screen === "playing") {
        const p0 = this.getHumanPlayer(0);
        if (p0 && !p0.isDead && !p0.isKnockedOut) {
          this.releaseSecondaryAction(p0);
        }
      }
    });
    this.canvas.addEventListener("mousedown", (e) => {
      this.audio.unlock();
      if (this.screen !== "playing") return;
      const p0 = this.getHumanPlayer(0);
      if (p0 && p0.isKnockedOut) {
        this.handleKnockoutMash(p0);
        return;
      }
      if (!this.pointerLocked && this.lobby.mode !== "local") {
        this.requestPointerLock();
      }
      if (e.button === 0) {
        this.mouseLeftDown = true;
        if (p0 && !p0.isDead) this.triggerPrimaryAttack(p0);
      } else if (e.button === 2) {
        this.mouseRightDown = true;
        if (p0 && !p0.isDead) this.triggerSecondaryAction(p0);
      }
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button === 0) this.mouseLeftDown = false;
      if (e.button === 2) {
        this.mouseRightDown = false;
        const p0 = this.getHumanPlayer(0);
        if (p0 && this.screen === "playing" && !p0.isDead && !p0.isKnockedOut) {
          this.releaseSecondaryAction(p0);
        }
      }
    });
    window.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("mousemove", (e) => {
      if (this.screen !== "playing" || !this.pointerLocked) return;
      const p0 = this.getHumanPlayer(0);
      if (!p0 || p0.isDead || p0.isKnockedOut) return;
      this.applyLookDelta(p0, e.movementX, e.movementY, this.settings.mouseSensitivity * 22e-4);
    });
    document.addEventListener("pointerlockchange", () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      this.emitHud();
    });
  }
  requestPointerLock() {
    try {
      const res = this.canvas.requestPointerLock?.();
      if (res && typeof res.catch === "function") {
        void res.catch(() => {
        });
      }
    } catch {
    }
  }
  exitPointerLock() {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
      }
    }
  }
  togglePointerLock() {
    if (this.lobby.mode === "local") return;
    if (this.pointerLocked || document.pointerLockElement === this.canvas) {
      this.exitPointerLock();
    } else {
      this.requestPointerLock();
    }
    this.emitHud();
  }
  applyLookDelta(f, dx, dy, scale) {
    f.yaw -= dx * scale;
    const inv = this.settings.invertY ? -1 : 1;
    f.pitch = Math.max(-1.25, Math.min(1.25, f.pitch - dy * scale * inv));
    f.fpsArms?.addLookInertia(dx, dy);
  }
  handleTouchLook(dx, dy) {
    if (this.screen !== "playing") return;
    const p0 = this.getHumanPlayer(0);
    if (!p0 || p0.isDead || p0.isKnockedOut) return;
    this.applyLookDelta(p0, dx, dy, this.settings.mouseSensitivity * 5e-3);
  }
  setupTitleScene() {
    this.titleGroup.clear();
    this.titleFighters = [];
    const arenaPreview = buildArena("blocks");
    this.titleGroup.add(arenaPreview.group);
    const combos = [
      ["red", "base", -3.2, 0],
      ["blue", "shark", 3.2, 0],
      ["green", "frog", 0, -4.5],
      ["yellow", "astronaut", 0, 4.5]
    ];
    combos.forEach(([col, suit, x, z], idx) => {
      const rig = new GummyCharacterRig(col, suit);
      rig.root.position.set(x, 2.75, z);
      rig.root.lookAt(0, 2.75, 0);
      this.titleGroup.add(rig.root);
      this.titleFighters.push({ rig, basePos: new THREE4.Vector3(x, 2.75, z), phase: idx * 1.6, side: idx % 2 === 0 ? 1 : -1 });
    });
  }
  setupLobbyPreviewScene() {
    this.lobbyPreviewGroup.clear();
    const ped = new THREE4.Mesh(
      new THREE4.CylinderGeometry(1.45, 1.7, 0.45, 24),
      new THREE4.MeshStandardMaterial({ color: 3900150, roughness: 0.35 })
    );
    ped.position.set(0, -0.22, 0);
    ped.receiveShadow = true;
    this.lobbyPreviewGroup.add(ped);
    const ring = new THREE4.Mesh(
      new THREE4.TorusGeometry(1.52, 0.08, 10, 32),
      new THREE4.MeshStandardMaterial({ color: 16766011, emissive: 11171584, roughness: 0.3 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.02, 0);
    this.lobbyPreviewGroup.add(ring);
    this.lobbyPreviewRig = new GummyCharacterRig(this.lobby.playerColor, this.lobby.playerSuit);
    this.lobbyPreviewGroup.add(this.lobbyPreviewRig.root);
  }
  refreshLobbyPreview() {
    const previewColor = this.lobby.mode === "teams" ? this.lobby.teamColors.team1 : this.lobby.playerColor;
    this.lobbyPreviewRig?.applyAppearance(previewColor, this.lobby.playerSuit);
  }
  setLobbyCharacterPreviewVisible(visible) {
    this.lobbyShowCharacter3D = visible;
    this.lobbyPreviewGroup.visible = this.screen === "lobby" && visible;
    if (this.lobbyPreviewGroup.visible) {
      this.refreshLobbyPreview();
    }
  }
  setScreen(next) {
    if (next === "settings" || next === "controls") {
      if (this.screen !== "settings" && this.screen !== "controls") {
        this.previousScreenBeforeModal = this.screen;
      }
    }
    this.screen = next;
    if (next !== "team_select") {
      this.teamDraft.active = false;
    }
    if (next !== "playing") {
      this.exitPointerLock();
      this.scoreboardOpen = false;
    }
    this.titleGroup.visible = next === "title" || (next === "settings" || next === "controls") && this.previousScreenBeforeModal === "title";
    this.lobbyPreviewGroup.visible = next === "lobby" && this.lobbyShowCharacter3D;
    this.podiumGroup.visible = next === "results";
    this.worldGroup.visible = next === "playing" || next === "paused" || (next === "settings" || next === "controls") && this.previousScreenBeforeModal === "paused";
    if (this.titleGroup.visible) {
      this.scene.background = new THREE4.Color(5941759);
      this.scene.fog = new THREE4.Fog(8176895, 35, 120);
    } else if (next === "lobby" || next === "team_select") {
      this.scene.background = new THREE4.Color(1774643);
      this.scene.fog = new THREE4.Fog(1774643, 14, 42);
    } else if (this.podiumGroup.visible) {
      this.scene.background = new THREE4.Color(2042202);
      this.scene.fog = new THREE4.Fog(2042202, 18, 60);
    } else if (this.arena) {
      this.scene.background = new THREE4.Color(this.arena.meta.skyColor);
      this.scene.fog = new THREE4.Fog(this.arena.meta.fogColor, 34, 125);
    }
    this.onScreenChange?.(next);
    this.emitHud();
  }
  startTeamColorDraft() {
    this.teamDraft = {
      active: true,
      maxTime: 15,
      timeRemaining: 15,
      captains: [
        { team: 1, label: "Capit\xE1n Equipo 1 (T\xFA)", isHuman: true, color: null, confirmed: false },
        { team: 2, label: "Capit\xE1n Equipo 2 (Rivales)", isHuman: false, color: null, confirmed: false }
      ]
    };
    this.teamDraftBotTimer = 2.6;
    this.teamDraftEmitAccum = 0;
    this.setScreen("team_select");
  }
  isTeamColorTakenByOther(team, color) {
    return this.teamDraft.captains.some((c) => c.team !== team && c.color === color);
  }
  pickTeamCaptainColor(team, color) {
    if (!this.teamDraft.active) return false;
    if (this.isTeamColorTakenByOther(team, color)) return false;
    const cap = this.teamDraft.captains.find((c) => c.team === team);
    if (!cap) return false;
    cap.color = color;
    if (team === 1) this.lobby.teamColors.team1 = color;
    if (team === 2) this.lobby.teamColors.team2 = color;
    this.audio.playPickup();
    if (team === 1) {
      const botCap = this.teamDraft.captains.find((c) => c.team === 2);
      if (botCap && !botCap.color) {
        this.teamDraftBotTimer = Math.min(this.teamDraftBotTimer, 0.75);
      }
    }
    this.onTeamDraftUpdate?.(this.teamDraft);
    return true;
  }
  confirmTeamCaptainPick(team) {
    if (!this.teamDraft.active) return;
    const cap = this.teamDraft.captains.find((c) => c.team === team);
    if (!cap) return;
    if (!cap.color) {
      const free = PLAYER_COLORS.map((c) => c.id).find((id) => !this.isTeamColorTakenByOther(team, id));
      if (free) {
        cap.color = free;
        if (team === 1) this.lobby.teamColors.team1 = free;
        if (team === 2) this.lobby.teamColors.team2 = free;
      }
    }
    cap.confirmed = true;
    for (const other of this.teamDraft.captains) {
      if (!other.isHuman) {
        if (!other.color) {
          const available = PLAYER_COLORS.map((c) => c.id).filter(
            (id) => !this.isTeamColorTakenByOther(other.team, id)
          );
          const chosen = available[Math.floor(Math.random() * available.length)] ?? "orange";
          other.color = chosen;
          if (other.team === 1) this.lobby.teamColors.team1 = chosen;
          if (other.team === 2) this.lobby.teamColors.team2 = chosen;
        }
        other.confirmed = true;
      }
    }
    if (this.teamDraft.captains.every((c) => c.confirmed)) {
      this.finalizeTeamDraftAndStart();
    } else {
      this.onTeamDraftUpdate?.(this.teamDraft);
    }
  }
  finalizeTeamDraftAndStart() {
    const cap1 = this.teamDraft.captains.find((c) => c.team === 1);
    const cap2 = this.teamDraft.captains.find((c) => c.team === 2);
    const allIds = PLAYER_COLORS.map((c) => c.id);
    const c1 = cap1?.color ?? allIds[0];
    const c2 = cap2?.color && cap2.color !== c1 ? cap2.color : allIds.find((id) => id !== c1) ?? "orange";
    this.lobby.teamColors = { team1: c1, team2: c2 };
    this.teamDraft.active = false;
    this.startMatch("teams");
  }
  updateTeamDraft(dt) {
    if (!this.teamDraft.active) return;
    this.teamDraft.timeRemaining = Math.max(0, this.teamDraft.timeRemaining - dt);
    const botCap = this.teamDraft.captains.find((c) => !c.isHuman);
    if (botCap && !botCap.color) {
      this.teamDraftBotTimer -= dt;
      if (this.teamDraftBotTimer <= 0) {
        const available = PLAYER_COLORS.map((c) => c.id).filter(
          (id) => !this.isTeamColorTakenByOther(botCap.team, id)
        );
        const chosen = available[Math.floor(Math.random() * available.length)] ?? "orange";
        botCap.color = chosen;
        botCap.confirmed = true;
        if (botCap.team === 2) this.lobby.teamColors.team2 = chosen;
        this.audio.playClick();
        this.onTeamDraftUpdate?.(this.teamDraft);
      }
    }
    if (this.teamDraft.timeRemaining <= 0) {
      this.finalizeTeamDraftAndStart();
      return;
    }
    this.teamDraftEmitAccum += dt;
    if (this.teamDraftEmitAccum >= 0.1) {
      this.teamDraftEmitAccum = 0;
      this.onTeamDraftUpdate?.(this.teamDraft);
    }
  }
  startMatch(overrideMode, overrideArena) {
    if (overrideMode) this.lobby.mode = overrideMode;
    if (overrideArena) this.lobby.arena = overrideArena;
    this.worldGroup.clear();
    this.fighters = [];
    this.pickups = [];
    this.projectiles = [];
    this.particles = [];
    this.killfeed = [];
    this.suddenDeath = false;
    this.tutorialStep = 0;
    this.tutorialDone = false;
    this.tutorialMoveDist = 0;
    const arenaId = this.lobby.mode === "tutorial" ? "dojo" : this.lobby.arena;
    this.arena = buildArena(arenaId);
    this.worldGroup.add(this.arena.group);
    this.matchTimeRemaining = this.lobby.mode === "tutorial" ? 0 : this.lobby.rules.matchTimeSeconds;
    this.weaponSpawnTimer = 2;
    this.spawnMatchFighters();
    this.spawnInitialWeapons();
    this.setScreen("playing");
    if (this.lobby.mode !== "local") {
      this.requestPointerLock();
    }
  }
  spawnMatchFighters() {
    if (!this.arena) return;
    const mode = this.lobby.mode;
    const lives = mode === "tutorial" ? 99 : this.lobby.rules.lives;
    const colorOrder = ["red", "blue", "green", "yellow", "purple", "orange"];
    const suitOrder = ["base", "frog", "shark", "panda", "astronaut", "robot"];
    const createFighter = (name, isHuman, localSlot, team, colorId, suitId, spawnIdx) => {
      const rig = new GummyCharacterRig(colorId, suitId);
      const sp = this.arena.spawnPoints[spawnIdx % this.arena.spawnPoints.length].clone();
      rig.root.position.copy(sp);
      this.worldGroup.add(rig.root);
      let camera = null;
      let fpsArms = null;
      if (isHuman) {
        camera = new THREE4.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 220);
        fpsArms = new FPSArmsRig(colorId, suitId);
        camera.add(fpsArms.root);
        this.worldGroup.add(camera);
        rig.root.visible = false;
      }
      const yaw = Math.atan2(sp.x, sp.z);
      return {
        id: `f_${this.nextId++}`,
        name,
        isHuman,
        localSlot,
        team,
        colorId,
        suitId,
        rig,
        fpsArms,
        camera,
        pos: sp,
        vel: new THREE4.Vector3(),
        yaw,
        pitch: 0,
        grounded: false,
        crouching: false,
        sprinting: false,
        health: 100,
        maxHealth: 100,
        stun: 0,
        maxStun: 100,
        lives,
        weapon: null,
        ammo: 0,
        attackCooldown: 0,
        punchSide: 1,
        chargingPunch: false,
        chargeTime: 0,
        grabbingTargetId: null,
        grabbedById: null,
        grabTime: 0,
        grabTension: 0,
        grabPullX: 0,
        grabPullY: 0,
        prevYaw: yaw,
        prevGrounded: false,
        hitMarkerAlpha: 0,
        camShake: 0,
        camPunchPitch: 0,
        camPunchRoll: 0,
        isKnockedOut: false,
        koTimer: 0,
        koReviveProgress: 0,
        koCountThisLife: 0,
        koIdleTime: 0,
        koFalseHopeShake: 0,
        isDead: false,
        deathPos: sp.clone(),
        autoRespawnTimer: 0,
        deathGraceTimer: 0,
        lastAttackerId: null,
        lastDamageTime: 0,
        damageIndicatorAngle: null,
        damageIndicatorAlpha: 0,
        eliminations: 0,
        knockoutsCaused: 0,
        timesKnockedOut: 0,
        aiStrafeDir: Math.random() > 0.5 ? 1 : -1,
        aiDecisionTimer: 0.5,
        aiTargetId: null,
        aiMashAccum: 0,
        prevGpButtons: []
      };
    };
    if (mode === "local") {
      const count = Math.max(2, Math.min(4, this.lobby.localPlayerCount));
      for (let i = 0; i < count; i++) {
        const col = i === 0 ? this.lobby.playerColor : colorOrder[(i + 1) % colorOrder.length];
        const suit = i === 0 ? this.lobby.playerSuit : suitOrder[i % suitOrder.length];
        this.fighters.push(createFighter(`Jugador ${i + 1}`, true, i, 0, col, suit, i));
      }
    } else if (mode === "teams") {
      const teamSize = Math.max(1, Math.min(5, this.lobby.teamSize));
      const t1Color = this.lobby.teamColors.team1;
      const t2Color = this.lobby.teamColors.team2 !== t1Color ? this.lobby.teamColors.team2 : colorOrder.find((c) => c !== t1Color) ?? "orange";
      this.lobby.teamColors = { team1: t1Color, team2: t2Color };
      this.fighters.push(createFighter("T\xFA", true, 0, 1, t1Color, this.lobby.playerSuit, 0));
      for (let i = 1; i < teamSize; i++) {
        this.fighters.push(createFighter(`Aliado ${i}`, false, -1, 1, t1Color, suitOrder[i % suitOrder.length], i * 2));
      }
      for (let i = 0; i < teamSize; i++) {
        this.fighters.push(createFighter(`Rival ${i + 1}`, false, -1, 2, t2Color, suitOrder[(i + 2) % suitOrder.length], i * 2 + 1));
      }
    } else if (mode === "tutorial") {
      this.fighters.push(createFighter("T\xFA", true, 0, 1, this.lobby.playerColor, this.lobby.playerSuit, 0));
      const dummy = createFighter("Bot de Pr\xE1ctica", false, -1, 2, "yellow", "robot", 1);
      dummy.pos.set(0, 1.2, -3.5);
      dummy.rig.root.position.copy(dummy.pos);
      this.fighters.push(dummy);
    } else {
      this.fighters.push(createFighter("T\xFA", true, 0, 0, this.lobby.playerColor, this.lobby.playerSuit, 0));
      const botNames = ["Gomoso", "Rebote", "Chicle", "Muelle", "Plastil\xEDn"];
      const botCount = mode === "practice" ? 3 : 4;
      for (let i = 0; i < botCount; i++) {
        const col = colorOrder.filter((c) => c !== this.lobby.playerColor)[i % 5];
        const suit = suitOrder[(i + 1) % suitOrder.length];
        this.fighters.push(createFighter(botNames[i % botNames.length], false, -1, 0, col, suit, i + 1));
      }
    }
  }
  getAllowedWeapons() {
    const { firearmsEnabled, meleeEnabled } = this.lobby.rules;
    if (this.lobby.mode === "tutorial") return WEAPONS;
    const pool = [];
    if (meleeEnabled) pool.push(...MELEE_WEAPONS);
    if (firearmsEnabled) pool.push(...RANGED_WEAPONS);
    return pool;
  }
  spawnInitialWeapons() {
    if (!this.arena) return;
    const pool = this.getAllowedWeapons();
    if (pool.length === 0) return;
    for (const sp of this.arena.weaponSpawnPoints) {
      const def = pool[Math.floor(Math.random() * pool.length)];
      this.spawnPickup(def, sp.clone());
    }
  }
  spawnPickup(def, pos, vel, thrownById = null) {
    const mesh = buildWeaponMesh(def);
    mesh.position.copy(pos);
    this.worldGroup.add(mesh);
    const p = {
      id: this.nextId++,
      def,
      mesh,
      pos: pos.clone(),
      vel: vel ? vel.clone() : new THREE4.Vector3(),
      thrownById,
      isThrownProjectile: thrownById !== null,
      bounces: 0,
      age: 0
    };
    this.pickups.push(p);
    return p;
  }
  getHumanPlayer(slot = 0) {
    return this.fighters.find((f) => f.isHuman && f.localSlot === slot);
  }
  pauseGame() {
    if (this.screen !== "playing") return;
    this.setScreen("paused");
  }
  resumeGame() {
    if (this.screen !== "paused") return;
    this.setScreen("playing");
    if (this.lobby.mode !== "local") {
      this.requestPointerLock();
    }
  }
  manualRevivePlayer(slot = 0) {
    const p = this.getHumanPlayer(slot);
    if (p && p.isDead && p.lives > 0) {
      this.respawnFighter(p);
      this.audio.playRevive();
      if (this.lobby.mode !== "local" && slot === 0) this.requestPointerLock();
      this.emitHud();
    }
  }
  triggerKnockoutTest() {
    const p0 = this.getHumanPlayer(0);
    if (p0 && !p0.isDead && !p0.isKnockedOut) {
      this.enterKnockout(p0, null);
    }
  }
  skipTutorial() {
    this.tutorialDone = true;
    this.setScreen("title");
  }
  getDamageMult() {
    if (this.lobby.rules.damageLevel === "low") return 0.65;
    if (this.lobby.rules.damageLevel === "high") return 1.5;
    return 1;
  }
  isEnemy(a, b) {
    if (a.id === b.id) return false;
    if (a.team > 0 && a.team === b.team) return false;
    return true;
  }
  getForwardVector(f) {
    return new THREE4.Vector3(
      -Math.sin(f.yaw) * Math.cos(f.pitch),
      Math.sin(f.pitch),
      -Math.cos(f.yaw) * Math.cos(f.pitch)
    ).normalize();
  }
  triggerPrimaryAttack(f) {
    if (f.attackCooldown > 0 || f.isDead || f.isKnockedOut) return;
    if (f.grabbingTargetId) {
      this.releaseGrab(f, true);
      return;
    }
    if (!f.weapon) {
      f.attackCooldown = 0.26;
      f.punchSide *= -1;
      const sideKey = f.punchSide < 0 ? "left" : "right";
      f.fpsArms?.triggerPunch(sideKey, { heavy: false });
      f.rig.triggerPunch(f.punchSide, false);
      f.camPunchRoll += f.punchSide * 0.018;
      this.audio.playRubberPunch(false);
      this.performMeleeHit(f, 8, 22, 8.2, 2.7, false, sideKey, false);
      if (this.lobby.mode === "tutorial" && this.tutorialStep === 2) {
        this.advanceTutorial(3);
      }
      return;
    }
    const w = f.weapon;
    f.attackCooldown = w.cooldown;
    if (w.category === "melee") {
      f.fpsArms?.triggerPunch("right", { meleeSwing: true });
      f.rig.triggerPunch(1, true);
      f.camPunchRoll -= 0.025;
      this.audio.playWeaponSound(w.sound);
      this.performMeleeHit(f, w.healthDamage, w.stunDamage, w.knockback, w.range + 0.15, true, "right", true);
      if (this.lobby.mode === "tutorial" && this.tutorialStep === 4) {
        this.advanceTutorial(5);
      }
    } else {
      if (f.ammo <= 0) {
        f.weapon = null;
        f.fpsArms?.setWeapon(null);
        f.rig.setEquippedWeapon(null);
        return;
      }
      f.ammo -= 1;
      f.fpsArms?.triggerRecoil();
      f.camPunchPitch += 0.025;
      this.audio.playWeaponSound(w.sound);
      this.fireRangedWeapon(f, w);
      if (f.ammo <= 0) {
        f.weapon = null;
        f.fpsArms?.setWeapon(null);
        f.rig.setEquippedWeapon(null);
      }
      if (this.lobby.mode === "tutorial" && this.tutorialStep === 4) {
        this.advanceTutorial(5);
      }
    }
  }
  triggerSecondaryAction(f) {
    if (f.isDead || f.isKnockedOut) return;
    if (f.grabbingTargetId) {
      this.releaseGrab(f, true);
      return;
    }
    const target = this.findTargetInFront(f, 3.2, 0.52, true);
    if (target && !target.isDead) {
      f.grabbingTargetId = target.id;
      f.grabTime = 0;
      f.grabTension = 0.35;
      target.grabbedById = f.id;
      f.camPunchPitch += 0.03;
      this.audio.playGrab();
      if (this.lobby.mode === "tutorial" && this.tutorialStep === 3) {
        this.advanceTutorial(4);
      }
      return;
    }
    f.chargingPunch = true;
    f.chargeTime = 0;
  }
  releaseSecondaryAction(f) {
    if (f.grabbingTargetId) {
      if (f.grabTime >= 0.28) {
        this.releaseGrab(f, true);
      }
      return;
    }
    if (f.chargingPunch) {
      const power = Math.min(1, f.chargeTime / 0.55);
      f.chargingPunch = false;
      f.chargeTime = 0;
      if (power > 0.14) {
        f.attackCooldown = 0.44;
        f.fpsArms?.triggerPunch("both", { heavy: true });
        f.rig.triggerPunch(1, true);
        const fwd = this.getForwardVector(f);
        const lunge = 3.2 + power * 4.4;
        f.vel.x += fwd.x * lunge;
        f.vel.z += fwd.z * lunge;
        f.camPunchPitch += 0.04 * power;
        this.audio.playRubberPunch(true);
        this.performMeleeHit(f, 14 + power * 11, 35 + power * 26, 15 + power * 11, 3.1, true, "both", true);
        if (this.lobby.mode === "tutorial" && this.tutorialStep === 2) {
          this.advanceTutorial(3);
        }
      }
    }
  }
  releaseGrab(f, throwForward) {
    if (!f.grabbingTargetId) return;
    const victim = this.fighters.find((x) => x.id === f.grabbingTargetId);
    f.grabbingTargetId = null;
    f.grabTime = 0;
    f.grabTension = 0;
    f.grabPullX = 0;
    f.grabPullY = 0;
    if (victim) {
      victim.grabbedById = null;
      if (throwForward) {
        const fwd = this.getForwardVector(f);
        const swingCarry = victim.vel.clone().multiplyScalar(0.42);
        victim.vel.copy(fwd.clone().multiplyScalar(18.5)).add(swingCarry);
        victim.vel.y = Math.max(6.8, victim.vel.y + 6.4);
        victim.grounded = false;
        victim.lastAttackerId = f.id;
        victim.lastDamageTime = this.elapsed;
        f.fpsArms?.triggerGrabThrow();
        f.rig.triggerPunch(1, true);
        f.camPunchPitch += 0.055;
        f.camShake = Math.max(f.camShake, 0.14);
        this.spawnHitBurst(victim.pos.clone().add(new THREE4.Vector3(0, 1, 0)), 16777215, 6);
        this.audio.playThrow();
      }
    }
  }
  tryPickupWeapon(f) {
    let best = null;
    let bestDist = 3.2;
    for (const p of this.pickups) {
      if (p.isThrownProjectile) continue;
      const d = p.pos.distanceTo(f.pos);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (!best) return;
    if (f.weapon) {
      this.spawnPickup(f.weapon, f.pos.clone().add(new THREE4.Vector3(0, 1, 0)));
    }
    f.weapon = best.def;
    f.ammo = best.def.ammo;
    f.fpsArms?.setWeapon(best.def);
    f.rig.setEquippedWeapon(best.def);
    this.removePickup(best);
    this.audio.playPickup();
  }
  tryThrowWeapon(f) {
    if (!f.weapon) return;
    const def = f.weapon;
    f.weapon = null;
    f.ammo = 0;
    f.fpsArms?.setWeapon(null);
    f.rig.setEquippedWeapon(null);
    f.fpsArms?.triggerThrowWhip();
    f.rig.triggerThrow();
    f.camPunchPitch -= 0.035;
    f.camPunchRoll += 0.028;
    const eyeH = f.crouching ? 1.05 : 1.48;
    const eyePos = new THREE4.Vector3(f.pos.x, f.pos.y + eyeH, f.pos.z);
    const fwd = this.getForwardVector(f);
    const right = new THREE4.Vector3(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
    let aimDist = 16;
    const aimedEnemy = this.findTargetInFront(f, 28, 0.94, true);
    if (aimedEnemy) {
      aimDist = Math.max(2, eyePos.distanceTo(aimedEnemy.pos.clone().add(new THREE4.Vector3(0, 1.25, 0))));
    } else if (this.arena) {
      for (const cr of this.arena.crates) {
        if (!cr.alive) continue;
        const cPos = new THREE4.Vector3(cr.x, cr.y + 0.6, cr.z);
        const to = cPos.clone().sub(eyePos);
        const d = to.length();
        if (d < aimDist && d > 1 && to.normalize().dot(fwd) > 0.95) {
          aimDist = d;
        }
      }
    }
    const aimPoint = eyePos.clone().addScaledVector(fwd, aimDist);
    const start = eyePos.clone().addScaledVector(fwd, 0.78).addScaledVector(right, 0.14);
    start.y -= 0.06;
    const throwSpeed = 31;
    const gravity = 13.5;
    const toTarget = aimPoint.clone().sub(start);
    const dist = Math.max(1, toTarget.length());
    const flightTime = Math.min(0.9, dist / throwSpeed);
    const vel = toTarget.divideScalar(flightTime);
    vel.y += 0.5 * gravity * flightTime;
    if (vel.length() > 36) vel.setLength(36);
    const pk = this.spawnPickup(def, start, vel, f.id);
    pk.mesh.lookAt(aimPoint);
    this.audio.playThrow();
    if (this.lobby.mode === "tutorial" && this.tutorialStep === 4) {
      this.advanceTutorial(5);
    }
  }
  removePickup(p) {
    this.worldGroup.remove(p.mesh);
    const idx = this.pickups.indexOf(p);
    if (idx >= 0) this.pickups.splice(idx, 1);
  }
  findTargetInFront(attacker, range, minDot, includeKnockedOut) {
    const fwd = this.getForwardVector(attacker);
    const eyeH = attacker.crouching ? 1.05 : 1.45;
    const origin = new THREE4.Vector3(attacker.pos.x, attacker.pos.y + eyeH, attacker.pos.z);
    let best = null;
    let bestScore = Infinity;
    for (const target of this.fighters) {
      if (!this.isEnemy(attacker, target) || target.isDead) continue;
      if (!includeKnockedOut && target.isKnockedOut) continue;
      const dx = target.pos.x - origin.x;
      const dz = target.pos.z - origin.z;
      const horizDist = Math.hypot(dx, dz);
      const tProj = Math.max(0, Math.min(range, dx * fwd.x + dz * fwd.z));
      const rayY = origin.y + fwd.y * tProj;
      const clampedY = Math.max(target.pos.y + 0.25, Math.min(target.pos.y + 1.68, rayY));
      const targetPt = new THREE4.Vector3(target.pos.x, clampedY, target.pos.z);
      const to = targetPt.sub(origin);
      const dist = to.length();
      if (dist > range || dist < 0.01) continue;
      const dot = to.normalize().dot(fwd);
      const effMinDot = horizDist < 1.35 ? Math.min(minDot, 0.22) : minDot;
      if (dot >= effMinDot) {
        const score = (1 - dot) * 5 + dist * 0.35;
        if (score < bestScore) {
          bestScore = score;
          best = target;
        }
      }
    }
    return best;
  }
  performMeleeHit(attacker, hpDmg, stunDmg, knockback, range, canDisarm, side = "right", heavy = false) {
    const fwd = this.getForwardVector(attacker);
    const eyeH = attacker.crouching ? 1.05 : 1.42;
    const origin = new THREE4.Vector3(attacker.pos.x, attacker.pos.y + eyeH, attacker.pos.z);
    let connected = false;
    if (this.arena) {
      for (const crate of this.arena.crates) {
        if (!crate.alive) continue;
        const cPos = new THREE4.Vector3(crate.x, crate.y + 0.6, crate.z);
        const to = cPos.clone().sub(origin);
        if (to.length() <= range + 0.55 && to.normalize().dot(fwd) > 0.4) {
          this.damageCrate(crate, hpDmg + stunDmg * 0.5);
          connected = true;
        }
      }
    }
    const target = this.findTargetInFront(attacker, range, 0.42, true);
    if (target) {
      connected = true;
      if (canDisarm && target.weapon && target.weapon.category === "ranged") {
        const droppedDef = target.weapon;
        target.weapon = null;
        target.ammo = 0;
        target.fpsArms?.setWeapon(null);
        target.rig.setEquippedWeapon(null);
        const flyVel = new THREE4.Vector3((Math.random() - 0.5) * 9, 8.5, (Math.random() - 0.5) * 9);
        this.spawnPickup(droppedDef, target.pos.clone().add(new THREE4.Vector3(0, 1.4, 0)), flyVel);
        this.audio.playDisarm();
        this.addKillfeed(`${attacker.name} desarm\xF3 a ${target.name}!`, "#38bdf8");
      }
      const kbVec = fwd.clone().setY(heavy ? 0.42 : 0.32).normalize().multiplyScalar(knockback);
      this.applyDamage(target, attacker, hpDmg, stunDmg, kbVec);
      this.spawnHitBurst(target.pos.clone().add(new THREE4.Vector3(0, 1.25, 0)), heavy ? 16752412 : 16769075, heavy ? 12 : 8);
      attacker.hitMarkerAlpha = 1;
      attacker.camShake = Math.max(attacker.camShake, heavy ? 0.24 : 0.12);
      attacker.camPunchPitch += heavy ? 0.045 : 0.02;
      if (attacker.isHuman) {
        this.hitstopTimer = Math.max(this.hitstopTimer, heavy ? 0.046 : 0.026);
        this.audio.playHitConfirm(heavy);
      }
    }
    if (connected) {
      attacker.fpsArms?.triggerImpactBounce(side, heavy ? 1.25 : 0.85);
      attacker.rig.triggerImpactRecoil(side === "left" ? -1 : side === "right" ? 1 : 0, heavy ? 1.2 : 0.85);
    }
  }
  fireRangedWeapon(attacker, w) {
    const pellets = w.pellets ?? 1;
    const spread = w.spread ?? 0.015;
    const baseFwd = this.getForwardVector(attacker);
    const start = attacker.pos.clone().add(new THREE4.Vector3(0, 1.42, 0)).addScaledVector(baseFwd, 0.7);
    const projColor = w.sound === "laser" ? 2282478 : w.sound === "tennis" ? 14285213 : w.sound === "confetti" ? 16020150 : w.sound === "flare" ? 16733440 : 16638023;
    for (let i = 0; i < pellets; i++) {
      const dir = baseFwd.clone();
      dir.x += (Math.random() - 0.5) * spread * 2;
      dir.y += (Math.random() - 0.5) * spread * 2;
      dir.z += (Math.random() - 0.5) * spread * 2;
      dir.normalize();
      const radius = w.splashRadius ? 0.16 : w.sound === "tennis" ? 0.12 : 0.075;
      const mesh = new THREE4.Mesh(
        new THREE4.SphereGeometry(radius, 8, 6),
        new THREE4.MeshStandardMaterial({
          color: projColor,
          emissive: projColor,
          emissiveIntensity: 0.7
        })
      );
      mesh.position.copy(start);
      this.worldGroup.add(mesh);
      this.projectiles.push({
        mesh,
        pos: start.clone(),
        vel: dir.multiplyScalar(w.projectileSpeed ?? 60),
        ownerId: attacker.id,
        weapon: w,
        age: 0,
        maxAge: w.range / (w.projectileSpeed ?? 60)
      });
    }
  }
  damageCrate(crate, amount) {
    crate.hp -= amount;
    if (crate.hp <= 0) {
      crate.alive = false;
      crate.mesh.visible = false;
      crate.respawnTimer = 18;
      this.audio.playCrateBreak();
      this.spawnHitBurst(new THREE4.Vector3(crate.x, crate.y + 0.6, crate.z), 14261059, 12);
      const pool = this.getAllowedWeapons();
      if (pool.length > 0) {
        const def = pool[Math.floor(Math.random() * pool.length)];
        this.spawnPickup(def, new THREE4.Vector3(crate.x, crate.y + 0.7, crate.z), new THREE4.Vector3(0, 4.5, 0));
      }
    }
  }
  applyDamage(victim, attacker, hpDmg, stunDmg, knockback) {
    if (victim.isDead) return;
    const mult = this.getDamageMult();
    victim.vel.add(knockback);
    if (knockback.y > 0.5) victim.grounded = false;
    if (attacker) {
      victim.lastAttackerId = attacker.id;
      victim.lastDamageTime = this.elapsed;
      const dx = attacker.pos.x - victim.pos.x;
      const dz = attacker.pos.z - victim.pos.z;
      const angleToAttacker = Math.atan2(-dx, -dz);
      victim.damageIndicatorAngle = angleToAttacker - victim.yaw;
      victim.damageIndicatorAlpha = 1;
    }
    if (this.lobby.rules.instantDeath && this.lobby.mode !== "tutorial") {
      this.killFighter(victim, attacker, "\xA1Muerte instant\xE1nea!");
      return;
    }
    victim.health = Math.max(0, victim.health - hpDmg * mult);
    victim.stun = Math.min(victim.maxStun, victim.stun + stunDmg * mult);
    if (victim.health <= 0) {
      this.killFighter(victim, attacker, attacker?.weapon?.name ?? "combate");
      return;
    }
    if (!victim.isKnockedOut && victim.stun >= victim.maxStun) {
      this.enterKnockout(victim, attacker);
    }
  }
  enterKnockout(victim, attacker) {
    if (victim.isKnockedOut || victim.isDead) return;
    if (victim.grabbingTargetId) this.releaseGrab(victim, false);
    victim.isKnockedOut = true;
    victim.koTimer = 10;
    victim.koReviveProgress = 0;
    victim.koIdleTime = 0;
    victim.koFalseHopeShake = 0;
    victim.koCountThisLife = Math.min(3, victim.koCountThisLife + 1);
    victim.timesKnockedOut += 1;
    if (attacker) {
      attacker.knockoutsCaused += 1;
      this.addKillfeed(`${attacker.name} noque\xF3 a ${victim.name}! \u{1F4AB}`, "#facc15");
    }
    this.audio.playKnockout();
    if (victim.isHuman) {
      victim.rig.root.visible = true;
    }
  }
  handleKnockoutMash(f) {
    if (!f.isKnockedOut || f.isDead) return;
    f.koIdleTime = 0;
    if (f.koCountThisLife >= 3) {
      if (f.koReviveProgress < 86) {
        f.koReviveProgress = Math.min(89, f.koReviveProgress + 14);
      } else {
        f.koReviveProgress = Math.max(82, f.koReviveProgress - (1.8 + Math.random() * 2.2));
        f.koFalseHopeShake = 0.45;
      }
      return;
    }
    const baseGain = 11.5;
    const gain = f.koCountThisLife === 2 ? baseGain / 1.5 : baseGain;
    f.koReviveProgress = Math.min(100, f.koReviveProgress + gain);
    if (f.koReviveProgress >= 100) {
      f.isKnockedOut = false;
      f.stun = 0;
      f.koReviveProgress = 0;
      f.koTimer = 0;
      f.vel.y = 4.5;
      if (f.isHuman) f.rig.root.visible = false;
      this.audio.playRevive();
      if (this.lobby.mode === "tutorial" && this.tutorialStep === 5) {
        this.tutorialDone = true;
        this.addKillfeed("\xA1Tutorial completado! \u{1F389}", "#4ade80");
      }
    }
  }
  killFighter(victim, attacker, cause) {
    if (victim.isDead) return;
    if (victim.grabbingTargetId) this.releaseGrab(victim, false);
    if (victim.grabbedById) {
      const grabber = this.fighters.find((x) => x.id === victim.grabbedById);
      if (grabber) grabber.grabbingTargetId = null;
      victim.grabbedById = null;
    }
    victim.isDead = true;
    victim.isKnockedOut = false;
    victim.health = 0;
    victim.lives = Math.max(0, victim.lives - 1);
    victim.deathPos.copy(victim.pos);
    victim.autoRespawnTimer = 2.6;
    victim.deathGraceTimer = 0.35;
    if (victim.isHuman) {
      victim.rig.root.visible = true;
      if (this.lobby.mode !== "local" && victim.localSlot === 0) {
        this.exitPointerLock();
      }
    }
    let credit = attacker;
    if (!credit && victim.lastAttackerId && this.elapsed - victim.lastDamageTime < 6) {
      credit = this.fighters.find((x) => x.id === victim.lastAttackerId) ?? null;
    }
    if (credit && this.isEnemy(credit, victim)) {
      credit.eliminations += 1;
      this.addKillfeed(`${credit.name} elimin\xF3 a ${victim.name} (${cause})`, "#ff5e6c");
    } else {
      this.addKillfeed(`${victim.name} cay\xF3 (${cause})`, "#f97316");
    }
    this.audio.playDeathTrumpet();
    this.checkWinCondition();
  }
  respawnFighter(f) {
    if (!this.arena) return;
    const sp = this.arena.spawnPoints[Math.floor(Math.random() * this.arena.spawnPoints.length)].clone();
    f.pos.copy(sp);
    f.vel.set(0, 0, 0);
    f.health = f.maxHealth;
    f.stun = 0;
    f.isDead = false;
    f.isKnockedOut = false;
    f.koCountThisLife = 0;
    f.koTimer = 0;
    f.koReviveProgress = 0;
    f.weapon = null;
    f.ammo = 0;
    f.fpsArms?.setWeapon(null);
    f.rig.setEquippedWeapon(null);
    f.rig.root.position.copy(sp);
    if (f.isHuman) f.rig.root.visible = false;
  }
  checkWinCondition() {
    if (this.lobby.mode === "tutorial" || this.screen !== "playing") return;
    if (this.lobby.mode === "teams") {
      const t1Alive = this.fighters.some((f) => f.team === 1 && (f.lives > 0 || !f.isDead));
      const t2Alive = this.fighters.some((f) => f.team === 2 && (f.lives > 0 || !f.isDead));
      if (!t1Alive || !t2Alive) {
        const t1Name = getColorDef(this.lobby.teamColors.team1).name;
        const t2Name = getColorDef(this.lobby.teamColors.team2).name;
        this.finishMatch(t1Alive ? `\xA1Equipo ${t1Name} Gana!` : `\xA1Equipo ${t2Name} Gana!`);
      }
      return;
    }
    const alive = this.fighters.filter((f) => f.lives > 0 || !f.isDead);
    if (alive.length <= 1) {
      const winner = alive[0];
      this.finishMatch(winner ? `\xA1${winner.name} Gana!` : "\xA1Empate!");
    }
  }
  resolveTimeUp() {
    if (this.lobby.mode === "teams") {
      const t1Lives = this.fighters.filter((f) => f.team === 1).reduce((s, f) => s + f.lives, 0);
      const t2Lives = this.fighters.filter((f) => f.team === 2).reduce((s, f) => s + f.lives, 0);
      if (t1Lives !== t2Lives) {
        const t1Name = getColorDef(this.lobby.teamColors.team1).name;
        const t2Name = getColorDef(this.lobby.teamColors.team2).name;
        this.finishMatch(
          t1Lives > t2Lives ? `\xA1Equipo ${t1Name} Gana por Vidas!` : `\xA1Equipo ${t2Name} Gana por Vidas!`
        );
        return;
      }
    }
    const sorted = [...this.fighters].sort((a, b) => b.lives - a.lives || b.eliminations - a.eliminations);
    if (sorted.length >= 2 && sorted[0].lives === sorted[1].lives && sorted[0].eliminations === sorted[1].eliminations) {
      this.suddenDeath = true;
      for (const f of this.fighters) {
        if (!f.isDead && f.lives > 1) f.lives = 1;
      }
      this.addKillfeed("\u26A1 \xA1MUERTE S\xDABITA! Todos a 1 vida \u26A1", "#ef4444");
      return;
    }
    this.finishMatch(`\xA1${sorted[0]?.name ?? "Ganador"} Gana!`);
  }
  finishMatch(winnerLabel) {
    this.winnerText = winnerLabel;
    this.lastResultsStats = this.buildScoreboard();
    this.buildPodiumScene();
    this.audio.playVictoryFanfare();
    this.setScreen("results");
  }
  buildPodiumScene() {
    this.podiumGroup.clear();
    this.podiumRigs = [];
    const floor = new THREE4.Mesh(
      new THREE4.CylinderGeometry(8, 8.5, 0.5, 32),
      new THREE4.MeshStandardMaterial({ color: 3025238, roughness: 0.5 })
    );
    floor.position.y = -0.25;
    floor.receiveShadow = true;
    this.podiumGroup.add(floor);
    const heights = [2, 1.3, 0.85];
    const xPos = [0, -2.2, 2.2];
    const colors = [16766011, 13358561, 14251782];
    const top3 = this.lastResultsStats.slice(0, 3);
    top3.forEach((st, idx) => {
      const h = heights[idx];
      const ped = new THREE4.Mesh(
        new THREE4.BoxGeometry(1.75, h, 1.75),
        new THREE4.MeshStandardMaterial({ color: colors[idx], roughness: 0.32 })
      );
      ped.position.set(xPos[idx], h / 2, 0);
      ped.castShadow = true;
      ped.receiveShadow = true;
      this.podiumGroup.add(ped);
      const rig = new GummyCharacterRig(st.colorId, st.suitId);
      rig.root.position.set(xPos[idx], h, 0);
      this.podiumGroup.add(rig.root);
      this.podiumRigs.push(rig);
    });
  }
  getResultsData() {
    return { winnerText: this.winnerText, stats: this.lastResultsStats };
  }
  advanceTutorial(nextStep) {
    if (this.tutorialStep >= nextStep) return;
    this.tutorialStep = nextStep;
    this.audio.playPickup();
    if (nextStep === 5) {
      const p0 = this.getHumanPlayer(0);
      if (p0 && !p0.isKnockedOut) {
        this.enterKnockout(p0, null);
      }
    }
  }
  addKillfeed(text, color) {
    this.killfeed.unshift({ id: this.nextId++, text, color, age: 0 });
    if (this.killfeed.length > 5) this.killfeed.pop();
  }
  spawnHitBurst(pos, color, count) {
    const mat = new THREE4.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE4.Mesh(new THREE4.SphereGeometry(0.085, 6, 6), mat);
      m.position.copy(pos);
      this.worldGroup.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE4.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 6, (Math.random() - 0.5) * 9),
        age: 0,
        maxAge: 0.45 + Math.random() * 0.25,
        gravity: 16
      });
    }
  }
  step(dt) {
    const clamped = Math.min(0.05, Math.max(1e-4, dt));
    this.elapsed += clamped;
    if (this.titleGroup.visible) {
      this.updateTitleScene(clamped);
    }
    if (this.lobbyPreviewGroup.visible && this.lobbyPreviewRig) {
      this.lobbyPreviewRig.root.rotation.y = this.lobbyPreviewYaw;
      this.lobbyPreviewRig.updateAnimation(clamped, 1.4, {
        isRagdoll: false,
        isGrabbing: false,
        birdCount: 0,
        birdSpinBoost: 0
      });
    }
    if (this.podiumGroup.visible) {
      this.podiumRigs.forEach((rig, idx) => {
        rig.updateAnimation(clamped, 0, {
          isRagdoll: false,
          isGrabbing: false,
          isCelebrating: idx === 0,
          birdCount: 0,
          birdSpinBoost: 0
        });
      });
    }
    if (this.screen === "team_select") {
      this.updateTeamDraft(clamped);
    } else if (this.screen === "playing") {
      this.updateGameplay(clamped);
    }
  }
  updateTitleScene(dt) {
    const slowDt = dt * 0.35;
    const t = this.elapsed * 0.35;
    for (const tf of this.titleFighters) {
      const angle = t * 0.8 + tf.phase;
      const bounceDeriv = Math.cos(t * 2.2 + tf.phase) * 3.5;
      tf.rig.root.position.set(
        Math.cos(angle) * 2.7,
        2.75 + Math.abs(Math.sin(t * 2.2 + tf.phase)) * 0.45,
        Math.sin(angle) * 2.7
      );
      tf.rig.root.lookAt(0, 2.75, 0);
      if (Math.sin(t * 3.1 + tf.phase) > 0.88) tf.rig.triggerPunch(tf.side, false);
      tf.rig.updateAnimation(slowDt, 4.5, {
        isRagdoll: false,
        isGrabbing: false,
        birdCount: tf.phase > 3 ? 1 : 0,
        birdSpinBoost: 0,
        velY: bounceDeriv,
        yawRate: 0.8 * tf.side
      });
    }
    this.mainCamera.position.set(Math.cos(this.elapsed * 0.16) * 11, 7.2, Math.sin(this.elapsed * 0.16) * 11);
    this.mainCamera.lookAt(0, 3.6, 0);
  }
  updateGameplay(dt) {
    if (!this.arena) return;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateParticles(dt * 0.5);
      for (const f of this.fighters) {
        if (f.camShake > 0) f.camShake = Math.max(0, f.camShake - dt * 1.4);
      }
      return;
    }
    this.arena.update(dt, this.elapsed);
    if (this.lobby.mode !== "tutorial" && this.lobby.rules.matchTimeSeconds > 0 && !this.suddenDeath) {
      this.matchTimeRemaining = Math.max(0, this.matchTimeRemaining - dt);
      if (this.matchTimeRemaining <= 0) {
        this.resolveTimeUp();
        return;
      }
    }
    const pool = this.getAllowedWeapons();
    if (pool.length > 0 && this.pickups.length < 10) {
      this.weaponSpawnTimer -= dt;
      if (this.weaponSpawnTimer <= 0) {
        this.weaponSpawnTimer = 6.5;
        const sp = this.arena.weaponSpawnPoints[Math.floor(Math.random() * this.arena.weaponSpawnPoints.length)];
        const def = pool[Math.floor(Math.random() * pool.length)];
        this.spawnPickup(def, sp.clone());
      }
    }
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const f of this.fighters) {
      if (f.attackCooldown > 0) f.attackCooldown = Math.max(0, f.attackCooldown - dt);
      if (f.damageIndicatorAlpha > 0) f.damageIndicatorAlpha = Math.max(0, f.damageIndicatorAlpha - dt * 1.4);
      if (f.koFalseHopeShake > 0) f.koFalseHopeShake = Math.max(0, f.koFalseHopeShake - dt);
      if (f.hitMarkerAlpha > 0) f.hitMarkerAlpha = Math.max(0, f.hitMarkerAlpha - dt * 5.2);
      if (f.camShake > 0) f.camShake = Math.max(0, f.camShake - dt * 2.2);
      f.camPunchPitch *= Math.exp(-dt * 14);
      f.camPunchRoll *= Math.exp(-dt * 14);
      if (f.isDead) {
        if (f.deathGraceTimer > 0) f.deathGraceTimer = Math.max(0, f.deathGraceTimer - dt);
        f.rig.updateAnimation(dt, 0, {
          isRagdoll: true,
          isGrabbing: false,
          birdCount: 0,
          birdSpinBoost: 0
        });
        if (f.isHuman) {
          const gp = gamepads[f.localSlot];
          if (gp) {
            const startBtn = Boolean(gp.buttons[9]?.pressed);
            if (startBtn && !f.prevGpButtons[9]) this.pauseGame();
            f.prevGpButtons[9] = startBtn;
            const selectBtn = Boolean(gp.buttons[8]?.pressed);
            if (selectBtn && !f.prevGpButtons[8] && f.localSlot === 0 && this.lobby.mode !== "local") {
              this.togglePointerLock();
            }
            f.prevGpButtons[8] = selectBtn;
            const jumpBtn = Boolean(gp.buttons[0]?.pressed);
            if (jumpBtn && !f.prevGpButtons[0] && f.deathGraceTimer <= 0 && f.lives > 0 && this.lobby.rules.respawnMode === "manual") {
              this.manualRevivePlayer(f.localSlot);
            }
            f.prevGpButtons[0] = jumpBtn;
          }
        }
        if (f.lives > 0 && (!f.isHuman || this.lobby.rules.respawnMode === "auto")) {
          f.autoRespawnTimer -= dt;
          if (f.autoRespawnTimer <= 0) {
            this.respawnFighter(f);
          }
        }
        continue;
      }
      if (f.isKnockedOut) {
        this.updateKnockedOutFighter(f, dt, gamepads);
        continue;
      }
      if (f.stun > 0) f.stun = Math.max(0, f.stun - dt * 5.5);
      const preVelY = f.vel.y;
      if (f.isHuman) {
        this.updateHumanInput(f, dt, gamepads);
      } else {
        this.updateBotAI(f, dt);
      }
      this.integrateFighterPhysics(f, dt);
      if (f.grounded && !f.prevGrounded && preVelY < -3.5) {
        f.fpsArms?.triggerLandingBounce(preVelY);
      }
      f.prevGrounded = f.grounded;
      if (f.grabbingTargetId) {
        const vic = this.fighters.find((x) => x.id === f.grabbingTargetId);
        if (!vic || vic.isDead) {
          f.grabbingTargetId = null;
          f.grabTime = 0;
          f.grabTension = 0;
          f.grabPullX = 0;
          f.grabPullY = 0;
        } else {
          f.grabTime += dt;
          const fwd = this.getForwardVector(f);
          const right = new THREE4.Vector3(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
          const holdPos = f.pos.clone().add(new THREE4.Vector3(0, 0.85, 0)).addScaledVector(fwd, 1.65);
          holdPos.y = Math.max(f.pos.y + 0.15, holdPos.y);
          const toHold = holdPos.clone().sub(vic.pos);
          const stretchDist = toHold.length();
          const springK = 92;
          vic.vel.addScaledVector(toHold, springK * dt);
          vic.vel.multiplyScalar(Math.exp(-10.5 * dt));
          vic.pos.addScaledVector(vic.vel, dt);
          const afterOffset = vic.pos.clone().sub(holdPos);
          if (afterOffset.length() > 1.25) {
            afterOffset.setLength(1.25);
            vic.pos.copy(holdPos).add(afterOffset);
          }
          vic.grounded = false;
          const lagVec = vic.pos.clone().sub(holdPos);
          f.grabTension = Math.min(1, stretchDist / 1.15);
          f.grabPullX = lagVec.dot(right) * 0.22;
          f.grabPullY = lagVec.y * 0.22;
        }
      } else {
        f.grabTension *= Math.exp(-dt * 12);
        f.grabPullX *= Math.exp(-dt * 12);
        f.grabPullY *= Math.exp(-dt * 12);
      }
      const rawDyaw = f.yaw - f.prevYaw;
      const dYaw = Math.atan2(Math.sin(rawDyaw), Math.cos(rawDyaw));
      const yawRate = dYaw / Math.max(1e-3, dt);
      f.prevYaw = f.yaw;
      const sinY = Math.sin(f.yaw);
      const cosY = Math.cos(f.yaw);
      const fwdSpeed = -sinY * f.vel.x - cosY * f.vel.z;
      const strafeSpeed = cosY * f.vel.x - sinY * f.vel.z;
      f.rig.root.position.copy(f.pos);
      f.rig.root.rotation.y = f.yaw + Math.PI;
      const horizSpeed = Math.hypot(f.vel.x, f.vel.z);
      const chargeRatio = f.chargingPunch ? Math.min(1, f.chargeTime / 0.55) : 0;
      f.rig.updateAnimation(dt, horizSpeed, {
        isRagdoll: false,
        isGrabbing: f.grabbingTargetId !== null,
        birdCount: f.koCountThisLife,
        birdSpinBoost: 0,
        crouching: f.crouching,
        velY: f.vel.y,
        yawRate,
        chargeRatio,
        grabTension: f.grabTension
      });
      if (f.fpsArms) {
        f.fpsArms.update(dt, {
          moveSpeed: horizSpeed,
          strafeSpeed,
          fwdSpeed,
          velY: f.vel.y,
          sprinting: f.sprinting,
          grabbing: f.grabbingTargetId !== null,
          grabTension: f.grabTension,
          grabPullX: f.grabPullX,
          grabPullY: f.grabPullY,
          chargeRatio,
          hasWeapon: f.weapon !== null,
          isMeleeWeapon: f.weapon?.category === "melee"
        });
      }
    }
    this.updatePickups(dt);
    this.updateProjectiles(dt);
    this.updateParticles(dt);
    for (let i = this.killfeed.length - 1; i >= 0; i--) {
      this.killfeed[i].age += dt;
      if (this.killfeed[i].age > 6.5) this.killfeed.splice(i, 1);
    }
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }
  updateKnockedOutFighter(f, dt, gamepads) {
    f.koTimer -= dt;
    f.koIdleTime += dt;
    this.integrateFighterPhysics(f, dt);
    f.vel.x *= 0.88;
    f.vel.z *= 0.88;
    f.rig.root.position.copy(f.pos);
    const isFalseHope = f.koCountThisLife >= 3;
    const urgency = isFalseHope ? 1 : Math.max(0, 1 - f.koTimer / 10);
    if (f.isHuman && f.localSlot === 0) {
      this.audio.tickBirdChirp(dt, urgency);
    }
    if (f.isHuman) {
      const gp = gamepads[f.localSlot];
      if (gp) {
        for (let b = 0; b < 4; b++) {
          const pressed = Boolean(gp.buttons[b]?.pressed);
          if (pressed && !f.prevGpButtons[b]) {
            this.handleKnockoutMash(f);
          }
          f.prevGpButtons[b] = pressed;
        }
      }
    } else {
      const diff = getDifficultyDef(this.lobby.botDifficulty);
      f.aiMashAccum += dt * diff.mashRate;
      if (f.aiMashAccum >= 1) {
        f.aiMashAccum -= 1;
        this.handleKnockoutMash(f);
      }
    }
    f.rig.updateAnimation(dt, 0, {
      isRagdoll: true,
      isGrabbing: false,
      birdCount: f.koCountThisLife,
      birdSpinBoost: isFalseHope ? 1.2 + (10 - f.koTimer) * 0.25 : urgency * 0.5
    });
    if (f.koTimer <= 0) {
      this.killFighter(f, null, "Noqueo agotado");
    }
  }
  updateHumanInput(f, dt, gamepads) {
    let moveForward = 0;
    let moveRight = 0;
    let wantJump = false;
    let wantSprint = false;
    let wantCrouch = false;
    const useKeyboard = this.lobby.mode !== "local";
    if (useKeyboard && f.localSlot === 0) {
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) moveForward += 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) moveForward -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) moveRight += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) moveRight -= 1;
      if (this.keys.has("Space")) wantJump = true;
      if (this.keys.has("ShiftLeft") || this.keys.has("ShiftRight")) wantSprint = true;
      if (this.keys.has("ControlLeft") || this.keys.has("KeyC")) wantCrouch = true;
      if (this.mouseLeftDown && f.weapon?.category === "ranged" && f.attackCooldown <= 0) {
        this.triggerPrimaryAttack(f);
      }
      if (f.chargingPunch) {
        f.chargeTime += dt;
      }
    }
    const gp = gamepads[f.localSlot];
    if (gp) {
      const dead = 0.18;
      const lx = Math.abs(gp.axes[0] ?? 0) > dead ? gp.axes[0] : 0;
      const ly = Math.abs(gp.axes[1] ?? 0) > dead ? gp.axes[1] : 0;
      const rx = Math.abs(gp.axes[2] ?? 0) > dead ? gp.axes[2] : 0;
      const ry = Math.abs(gp.axes[3] ?? 0) > dead ? gp.axes[3] : 0;
      moveRight += lx;
      moveForward -= ly;
      if (rx !== 0 || ry !== 0) {
        this.applyLookDelta(f, rx * 42 * dt, ry * 36 * dt, this.settings.gamepadSensitivity * 0.065);
      }
      if (gp.buttons[0]?.pressed) wantJump = true;
      if (gp.buttons[10]?.pressed) wantSprint = true;
      if (gp.buttons[1]?.pressed) wantCrouch = true;
      const startBtn = Boolean(gp.buttons[9]?.pressed);
      if (startBtn && !f.prevGpButtons[9]) this.pauseGame();
      f.prevGpButtons[9] = startBtn;
      const selectBtn = Boolean(gp.buttons[8]?.pressed);
      if (selectBtn && !f.prevGpButtons[8] && f.localSlot === 0 && this.lobby.mode !== "local") {
        this.togglePointerLock();
      }
      f.prevGpButtons[8] = selectBtn;
      f.prevGpButtons[0] = Boolean(gp.buttons[0]?.pressed);
      const r2 = Boolean(gp.buttons[7]?.pressed);
      if (r2 && (!f.prevGpButtons[7] || f.weapon?.category === "ranged")) {
        this.triggerPrimaryAttack(f);
      }
      f.prevGpButtons[7] = r2;
      const l2 = Boolean(gp.buttons[6]?.pressed);
      if (l2 && !f.prevGpButtons[6]) this.triggerSecondaryAction(f);
      if (!l2 && f.prevGpButtons[6]) this.releaseSecondaryAction(f);
      if (l2 && f.chargingPunch) f.chargeTime += dt;
      f.prevGpButtons[6] = l2;
      const bx = Boolean(gp.buttons[2]?.pressed);
      if (bx && !f.prevGpButtons[2]) this.tryPickupWeapon(f);
      f.prevGpButtons[2] = bx;
      const by = Boolean(gp.buttons[3]?.pressed);
      if (by && !f.prevGpButtons[3]) this.tryThrowWeapon(f);
      f.prevGpButtons[3] = by;
    }
    f.crouching = wantCrouch;
    f.sprinting = wantSprint && !wantCrouch && moveForward > 0.2;
    const baseSpeed = f.crouching ? 4.4 : f.sprinting ? 10.6 : 7.4;
    const len = Math.hypot(moveForward, moveRight);
    if (len > 0.01) {
      const nf = moveForward / Math.max(1, len);
      const nr = moveRight / Math.max(1, len);
      const sin = Math.sin(f.yaw);
      const cos = Math.cos(f.yaw);
      const wishX = -sin * nf + cos * nr;
      const wishZ = -cos * nf - sin * nr;
      const accel = f.grounded ? 14 : 4.5;
      f.vel.x += (wishX * baseSpeed - f.vel.x) * Math.min(1, dt * accel);
      f.vel.z += (wishZ * baseSpeed - f.vel.z) * Math.min(1, dt * accel);
      if (this.lobby.mode === "tutorial" && this.tutorialStep === 0) {
        this.tutorialMoveDist += baseSpeed * dt;
        if (this.tutorialMoveDist > 3.5) this.advanceTutorial(1);
      }
    } else if (f.grounded) {
      f.vel.x *= Math.max(0, 1 - dt * 10);
      f.vel.z *= Math.max(0, 1 - dt * 10);
    }
    if (wantJump && f.grounded) {
      f.vel.y = 9.4;
      f.grounded = false;
      this.audio.playJump();
      if (this.lobby.mode === "tutorial" && this.tutorialStep === 1) {
        this.advanceTutorial(2);
      }
    }
    if (wantCrouch && this.lobby.mode === "tutorial" && this.tutorialStep === 1) {
      this.advanceTutorial(2);
    }
  }
  updateBotAI(f, dt) {
    if (this.lobby.mode === "tutorial") {
      f.vel.x *= 0.85;
      f.vel.z *= 0.85;
      const p0 = this.getHumanPlayer(0);
      if (p0) {
        f.yaw = Math.atan2(-(p0.pos.x - f.pos.x), -(p0.pos.z - f.pos.z));
      }
      return;
    }
    const diff = getDifficultyDef(this.lobby.botDifficulty);
    f.aiDecisionTimer -= dt;
    if (f.aiDecisionTimer <= 0) {
      f.aiDecisionTimer = 0.55 + Math.random() * 0.55;
      f.aiStrafeDir = Math.random() > 0.5 ? 1 : -1;
      let closest = null;
      let minD = Infinity;
      for (const other of this.fighters) {
        if (!this.isEnemy(f, other) || other.isDead) continue;
        const d = f.pos.distanceTo(other.pos);
        if (d < minD) {
          minD = d;
          closest = other;
        }
      }
      f.aiTargetId = closest?.id ?? null;
    }
    const target = this.fighters.find((x) => x.id === f.aiTargetId && !x.isDead);
    if (!target) return;
    if (!f.weapon && this.pickups.length > 0) {
      const near = this.pickups.find((p) => !p.isThrownProjectile && p.pos.distanceTo(f.pos) < 8);
      if (near) {
        const dx2 = near.pos.x - f.pos.x;
        const dz2 = near.pos.z - f.pos.z;
        f.yaw = Math.atan2(-dx2, -dz2);
        const spd2 = 6.8 * diff.speedMult;
        f.vel.x += (-Math.sin(f.yaw) * spd2 - f.vel.x) * Math.min(1, dt * 8);
        f.vel.z += (-Math.cos(f.yaw) * spd2 - f.vel.z) * Math.min(1, dt * 8);
        if (near.pos.distanceTo(f.pos) < 2.3) this.tryPickupWeapon(f);
        return;
      }
    }
    const dx = target.pos.x - f.pos.x;
    const dz = target.pos.z - f.pos.z;
    const dist = Math.hypot(dx, dz);
    const desiredYaw = Math.atan2(-dx, -dz) + (Math.random() - 0.5) * diff.aimError;
    f.yaw += Math.atan2(Math.sin(desiredYaw - f.yaw), Math.cos(desiredYaw - f.yaw)) * Math.min(1, dt * 7);
    f.pitch = Math.max(-0.5, Math.min(0.5, (target.pos.y - f.pos.y) / Math.max(2, dist)));
    const preferredRange = f.weapon?.category === "ranged" ? 10 : 2.1;
    const spd = 6.8 * diff.speedMult;
    let wishX = 0;
    let wishZ = 0;
    if (Math.hypot(f.pos.x, f.pos.z) > 21) {
      wishX = -f.pos.x;
      wishZ = -f.pos.z;
    } else {
      const fwdX = -Math.sin(f.yaw);
      const fwdZ = -Math.cos(f.yaw);
      const rightX = Math.cos(f.yaw);
      const rightZ = -Math.sin(f.yaw);
      const moveFwd = dist > preferredRange ? 1 : dist < preferredRange * 0.6 ? -0.5 : 0.1;
      wishX = fwdX * moveFwd + rightX * f.aiStrafeDir * 0.45;
      wishZ = fwdZ * moveFwd + rightZ * f.aiStrafeDir * 0.45;
    }
    const wLen = Math.hypot(wishX, wishZ) || 1;
    f.vel.x += (wishX / wLen * spd - f.vel.x) * Math.min(1, dt * 8);
    f.vel.z += (wishZ / wLen * spd - f.vel.z) * Math.min(1, dt * 8);
    const attackRange = f.weapon ? f.weapon.range * 0.85 : 2.5;
    if (dist <= attackRange && f.attackCooldown <= 0 && Math.random() < dt * 4.5 * diff.attackRate) {
      this.triggerPrimaryAttack(f);
    }
  }
  integrateFighterPhysics(f, dt) {
    if (!this.arena || f.grabbedById) return;
    let gravity = 24;
    for (const h of this.arena.hazards) {
      const horiz = Math.hypot(f.pos.x - h.x, f.pos.z - h.z);
      if (horiz <= h.radius && f.pos.y >= h.y - 0.5 && f.pos.y <= h.y + h.height) {
        if (h.type === "low_gravity") {
          gravity = 10.5;
        } else if (h.type === "trampoline" && f.vel.y < 12) {
          f.vel.y = h.boostY ?? 16.5;
          f.grounded = false;
          this.audio.playTrampoline();
        } else if (h.type === "fan") {
          f.vel.y = Math.min(h.boostY ?? 14, f.vel.y + 38 * dt);
          f.grounded = false;
        } else if (h.type === "laser_gate" && h.active && !f.isKnockedOut) {
          const push = new THREE4.Vector3(f.pos.x - h.x, 4.5, f.pos.z - h.z).normalize().multiplyScalar(11);
          this.applyDamage(f, null, 22, 18, push);
        }
      }
    }
    f.vel.y -= gravity * dt;
    const prevY = f.pos.y;
    f.pos.x += f.vel.x * dt;
    f.pos.y += f.vel.y * dt;
    f.pos.z += f.vel.z * dt;
    f.grounded = false;
    const radius = 0.42;
    const height = f.crouching ? 1.25 : 1.7;
    for (const c of this.arena.colliders) {
      const overlapX = f.pos.x + radius > c.minX && f.pos.x - radius < c.maxX;
      const overlapZ = f.pos.z + radius > c.minZ && f.pos.z - radius < c.maxZ;
      if (!overlapX || !overlapZ) continue;
      if (prevY >= c.maxY - 0.35 && f.pos.y <= c.maxY && f.vel.y <= 0) {
        f.pos.y = c.maxY;
        f.vel.y = 0;
        f.grounded = true;
        if (c.isMoving) {
          f.pos.x += (c.velX ?? 0) * dt;
          f.pos.z += (c.velZ ?? 0) * dt;
        }
      } else if (f.pos.y < c.maxY - 0.3 && f.pos.y + height > c.minY) {
        const penL = f.pos.x + radius - c.minX;
        const penR = c.maxX - (f.pos.x - radius);
        const penF = f.pos.z + radius - c.minZ;
        const penB = c.maxZ - (f.pos.z - radius);
        const minPen = Math.min(penL, penR, penF, penB);
        if (minPen === penL) f.pos.x -= penL;
        else if (minPen === penR) f.pos.x += penR;
        else if (minPen === penF) f.pos.z -= penF;
        else f.pos.z += penB;
      }
    }
    if (this.arena.meta.lavaY !== void 0 && f.pos.y <= this.arena.meta.lavaY + 0.15) {
      this.killFighter(f, null, "Lava de goma");
    } else if (f.pos.y < this.arena.meta.fallY) {
      this.killFighter(f, null, "Ca\xEDda al vac\xEDo");
    }
  }
  updatePickups(dt) {
    if (!this.arena) return;
    const segDelta = new THREE4.Vector3();
    const closestOnSeg = new THREE4.Vector3();
    const prevPos = new THREE4.Vector3();
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      if (p.isThrownProjectile) {
        prevPos.copy(p.pos);
        p.vel.y -= 13.5 * dt;
        p.pos.addScaledVector(p.vel, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.x += dt * 16;
        p.mesh.rotation.z += dt * 11;
        segDelta.subVectors(p.pos, prevPos);
        const segLenSq = segDelta.lengthSq();
        let hitSomething = false;
        for (const f of this.fighters) {
          if (f.id === p.thrownById || f.isDead) continue;
          let t = 0;
          if (segLenSq > 1e-6) {
            const fx = f.pos.x - prevPos.x;
            const fz = f.pos.z - prevPos.z;
            const fy = f.pos.y + 1.05 - prevPos.y;
            t = Math.max(0, Math.min(1, (fx * segDelta.x + fy * segDelta.y + fz * segDelta.z) / segLenSq));
          }
          closestOnSeg.copy(prevPos).addScaledVector(segDelta, t);
          const capY = Math.max(f.pos.y + 0.22, Math.min(f.pos.y + 1.72, closestOnSeg.y));
          const dist = Math.hypot(closestOnSeg.x - f.pos.x, closestOnSeg.y - capY, closestOnSeg.z - f.pos.z);
          if (dist < 0.72) {
            const thrower = this.fighters.find((x) => x.id === p.thrownById) ?? null;
            const isHeadshot = closestOnSeg.y >= f.pos.y + 1.22;
            const hpDmg = isHeadshot ? 16 : 11;
            const stunDmg = isHeadshot ? 72 : 52;
            const kb = p.vel.clone().normalize().setY(0.35).normalize().multiplyScalar(isHeadshot ? 14.5 : 11.5);
            this.applyDamage(f, thrower, hpDmg, stunDmg, kb);
            this.audio.playWeaponSound(p.def.sound);
            this.spawnHitBurst(closestOnSeg, isHeadshot ? 16752412 : 16436245, isHeadshot ? 14 : 10);
            if (thrower) {
              thrower.hitMarkerAlpha = 1;
              if (thrower.isHuman) {
                this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
                this.audio.playHitConfirm(true);
              }
            }
            if (isHeadshot && thrower) {
              this.addKillfeed(`\u{1F3AF} ${thrower.name} le dio en la cara a ${f.name} con ${p.def.name}!`, "#fde047");
            }
            p.isThrownProjectile = false;
            p.vel.set(-p.vel.x * 0.2 + (Math.random() - 0.5) * 4, 4.8, -p.vel.z * 0.2 + (Math.random() - 0.5) * 4);
            hitSomething = true;
            break;
          }
        }
        if (!hitSomething) {
          for (const cr of this.arena.crates) {
            if (!cr.alive) continue;
            const cPos = new THREE4.Vector3(cr.x, cr.y + 0.6, cr.z);
            let t = 0;
            if (segLenSq > 1e-6) {
              t = Math.max(0, Math.min(1, cPos.clone().sub(prevPos).dot(segDelta) / segLenSq));
            }
            closestOnSeg.copy(prevPos).addScaledVector(segDelta, t);
            if (closestOnSeg.distanceTo(cPos) < 0.92) {
              this.damageCrate(cr, 48);
              this.audio.playWeaponSound(p.def.sound);
              const thrower = this.fighters.find((x) => x.id === p.thrownById) ?? null;
              if (thrower) thrower.hitMarkerAlpha = 1;
              p.isThrownProjectile = false;
              p.vel.set((Math.random() - 0.5) * 4, 4.5, (Math.random() - 0.5) * 4);
              hitSomething = true;
              break;
            }
          }
        }
        if (!hitSomething) {
          for (const c of this.arena.colliders) {
            const insideX = p.pos.x + 0.22 > c.minX && p.pos.x - 0.22 < c.maxX;
            const insideZ = p.pos.z + 0.22 > c.minZ && p.pos.z - 0.22 < c.maxZ;
            const insideY = p.pos.y + 0.22 > c.minY && p.pos.y - 0.22 < c.maxY;
            if (!insideX || !insideZ || !insideY) continue;
            if (prevPos.y >= c.maxY - 0.1 && p.vel.y <= 0) {
              p.pos.y = c.maxY + 0.25;
              p.vel.y = Math.abs(p.vel.y) * 0.42;
              p.vel.x *= 0.62;
              p.vel.z *= 0.62;
            } else {
              p.pos.copy(prevPos);
              p.vel.x *= -0.45;
              p.vel.z *= -0.45;
              p.vel.y = Math.max(2.5, p.vel.y * 0.5);
            }
            p.bounces += 1;
            this.spawnHitBurst(p.pos, 14870768, 4);
            if (p.bounces >= 1 || p.vel.length() < 6) {
              p.isThrownProjectile = false;
            }
            break;
          }
        }
      } else {
        if (p.vel.lengthSq() > 0.05) {
          p.vel.y -= 20 * dt;
          p.pos.addScaledVector(p.vel, dt);
          for (const c of this.arena.colliders) {
            if (p.pos.x >= c.minX && p.pos.x <= c.maxX && p.pos.z >= c.minZ && p.pos.z <= c.maxZ) {
              if (p.pos.y <= c.maxY + 0.55 && p.pos.y >= c.minY) {
                p.pos.y = c.maxY + 0.55;
                p.vel.set(0, 0, 0);
              }
            }
          }
        }
        p.mesh.position.set(p.pos.x, p.pos.y + Math.sin(this.elapsed * 3 + p.id) * 0.12, p.pos.z);
        p.mesh.rotation.y += dt * 1.8;
      }
      if (p.pos.y < -14 || p.age > 45) {
        this.removePickup(p);
      }
    }
  }
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dt;
      if (pr.weapon.splashRadius) pr.vel.y -= 14 * dt;
      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      let hit = false;
      const attacker = this.fighters.find((x) => x.id === pr.ownerId) ?? null;
      if (this.arena) {
        for (const cr of this.arena.crates) {
          if (!cr.alive) continue;
          if (pr.pos.distanceTo(new THREE4.Vector3(cr.x, cr.y + 0.6, cr.z)) < 0.85) {
            this.damageCrate(cr, pr.weapon.healthDamage);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const f of this.fighters) {
          if (f.id === pr.ownerId || f.isDead) continue;
          const center = f.pos.clone().add(new THREE4.Vector3(0, 1, 0));
          if (pr.pos.distanceTo(center) < 0.78) {
            const kb = pr.vel.clone().normalize().multiplyScalar(pr.weapon.knockback);
            this.applyDamage(f, attacker, pr.weapon.healthDamage, pr.weapon.stunDamage, kb);
            this.spawnHitBurst(pr.pos, pr.weapon.accentColor, 6);
            hit = true;
            break;
          }
        }
      }
      if ((hit || pr.age >= pr.maxAge) && pr.weapon.splashRadius) {
        this.spawnHitBurst(pr.pos, 16743168, 14);
        for (const f of this.fighters) {
          if (f.isDead) continue;
          const d = f.pos.distanceTo(pr.pos);
          if (d < pr.weapon.splashRadius) {
            const falloff = 1 - d / pr.weapon.splashRadius;
            const kb = f.pos.clone().sub(pr.pos).normalize().multiplyScalar(pr.weapon.knockback * falloff);
            kb.y = 6 * falloff;
            this.applyDamage(f, attacker, pr.weapon.healthDamage * falloff, pr.weapon.stunDamage * falloff, kb);
          }
        }
      }
      if (hit || pr.age >= pr.maxAge) {
        this.worldGroup.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }
  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      pt.vel.y -= pt.gravity * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      const s = Math.max(0.01, 1 - pt.age / pt.maxAge);
      pt.mesh.scale.setScalar(s);
      if (pt.age >= pt.maxAge) {
        this.worldGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
  }
  render() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    if (this.lobbyPreviewGroup.visible) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      const wide = w > 760;
      const aspect = w / h;
      const dist = 4.3;
      const halfW = dist * Math.tan(THREE4.MathUtils.degToRad(this.mainCamera.fov / 2)) * aspect;
      this.lobbyPreviewGroup.position.set(wide ? -halfW * 0.48 : 0, wide ? -0.15 : 0.2, 0);
      this.mainCamera.position.set(0, 1.15, dist);
      this.mainCamera.lookAt(0, 0.85, 0);
      this.renderer.render(this.scene, this.mainCamera);
      return;
    }
    if (this.podiumGroup.visible) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.mainCamera.position.set(Math.sin(this.elapsed * 0.35) * 2.2, 3.2, 7.6);
      this.mainCamera.lookAt(0, 1.8, 0);
      this.renderer.render(this.scene, this.mainCamera);
      return;
    }
    if (this.titleGroup.visible || !this.worldGroup.visible) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.renderer.render(this.scene, this.mainCamera);
      return;
    }
    const humans = this.fighters.filter((f) => f.isHuman && f.camera);
    if (humans.length <= 1) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      const p0 = humans[0];
      if (p0 && p0.camera) {
        const showThird = p0.isKnockedOut || p0.isDead;
        p0.rig.root.visible = showThird;
        if (p0.fpsArms) p0.fpsArms.root.visible = !showThird;
        this.positionPlayerCamera(p0, w / h);
        this.renderer.render(this.scene, p0.camera);
      } else {
        this.renderer.render(this.scene, this.mainCamera);
      }
      return;
    }
    this.renderer.setScissorTest(true);
    const cols = 2;
    const rows = humans.length > 2 ? 2 : 1;
    const cellW = Math.floor(w / cols);
    const cellH = Math.floor(h / rows);
    humans.forEach((p, idx) => {
      if (!p.camera) return;
      for (const other of humans) {
        const isSelf = other === p;
        const showThird = other.isKnockedOut || other.isDead;
        other.rig.root.visible = isSelf ? showThird : true;
        if (other.fpsArms) {
          other.fpsArms.root.visible = isSelf ? !showThird : false;
        }
      }
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = col * cellW;
      const y = (rows - 1 - row) * cellH;
      this.renderer.setViewport(x, y, cellW, cellH);
      this.renderer.setScissor(x, y, cellW, cellH);
      this.positionPlayerCamera(p, cellW / Math.max(1, cellH));
      this.renderer.render(this.scene, p.camera);
    });
    this.renderer.setScissorTest(false);
  }
  positionPlayerCamera(f, aspect) {
    if (!f.camera) return;
    f.camera.aspect = aspect;
    f.camera.updateProjectionMatrix();
    if (f.isDead || f.isKnockedOut) {
      if (f.fpsArms) f.fpsArms.root.visible = false;
      const focus = f.isDead ? f.deathPos : f.pos;
      const orbitA = f.isDead && f.lives <= 0 ? 0.6 : this.elapsed * 0.65;
      f.camera.position.set(
        focus.x + Math.sin(orbitA) * 4.4,
        focus.y + 2.6,
        focus.z + Math.cos(orbitA) * 4.4
      );
      f.camera.lookAt(focus.x, focus.y + 0.5, focus.z);
    } else {
      if (f.fpsArms) f.fpsArms.root.visible = true;
      const eyeH = f.crouching ? 1.05 : 1.48;
      const shakeAmp = f.camShake * 0.045;
      const sx = shakeAmp > 5e-4 ? Math.sin(this.elapsed * 75) * shakeAmp : 0;
      const sy = shakeAmp > 5e-4 ? Math.cos(this.elapsed * 63) * shakeAmp : 0;
      f.camera.position.set(f.pos.x + sx, f.pos.y + eyeH + sy, f.pos.z);
      f.camera.rotation.order = "YXZ";
      f.camera.rotation.y = f.yaw;
      f.camera.rotation.x = Math.max(-1.3, Math.min(1.3, f.pitch + f.camPunchPitch));
      f.camera.rotation.z = f.camPunchRoll;
    }
  }
  buildScoreboard() {
    return this.fighters.map((f) => ({
      id: f.id,
      name: f.name,
      isHuman: f.isHuman,
      localSlot: f.localSlot,
      team: f.team,
      colorId: f.colorId,
      suitId: f.suitId,
      eliminations: f.eliminations,
      knockoutsCaused: f.knockoutsCaused,
      timesKnockedOut: f.timesKnockedOut,
      livesRemaining: f.lives
    })).sort((a, b) => b.livesRemaining - a.livesRemaining || b.eliminations - a.eliminations);
  }
  getHudSnapshot() {
    const p0 = this.getHumanPlayer(0);
    let pickupPrompt = null;
    let targetingEnemy = false;
    let grabbingName = null;
    if (p0 && !p0.isDead && !p0.isKnockedOut) {
      for (const pk of this.pickups) {
        if (!pk.isThrownProjectile && pk.pos.distanceTo(p0.pos) < 3.2) {
          pickupPrompt = `[E] Recoger ${pk.def.name}`;
          break;
        }
      }
      targetingEnemy = this.findTargetInFront(p0, p0.weapon?.range ?? 18, 0.94, true) !== null;
      if (p0.grabbingTargetId) {
        grabbingName = this.fighters.find((x) => x.id === p0.grabbingTargetId)?.name ?? null;
      }
    }
    const koShowHelp = Boolean(
      p0?.isKnockedOut && (this.lobby.mode === "tutorial" || this.lobby.mode === "practice" || (p0?.koIdleTime ?? 0) >= 2)
    );
    return {
      health: Math.ceil(p0?.health ?? 0),
      maxHealth: p0?.maxHealth ?? 100,
      stun: Math.ceil(p0?.stun ?? 0),
      maxStun: p0?.maxStun ?? 100,
      lives: p0?.lives ?? 0,
      weaponName: p0?.weapon ? p0.weapon.name : "Pu\xF1os El\xE1sticos",
      weaponCategory: p0?.weapon ? p0.weapon.category : "unarmed",
      ammo: p0?.ammo ?? 0,
      maxAmmo: p0?.weapon?.ammo ?? 0,
      targetingEnemy,
      hitMarkerAlpha: p0?.hitMarkerAlpha ?? 0,
      chargeRatio: p0?.chargingPunch ? Math.min(1, p0.chargeTime / 0.55) : 0,
      grabTension: p0?.grabTension ?? 0,
      pickupPrompt,
      grabbingName,
      damageIndicatorAngle: p0?.damageIndicatorAngle ?? null,
      damageIndicatorAlpha: p0?.damageIndicatorAlpha ?? 0,
      isKnockedOut: Boolean(p0?.isKnockedOut),
      koTimer: Math.max(0, p0?.koTimer ?? 0),
      koReviveProgress: p0?.koReviveProgress ?? 0,
      koBirds: p0?.koCountThisLife ?? 0,
      koShowHelp,
      koFalseHopeShake: (p0?.koFalseHopeShake ?? 0) > 0,
      isDead: Boolean(p0?.isDead),
      canRevive: Boolean(p0?.isDead && (p0?.lives ?? 0) > 0 && this.lobby.rules.respawnMode === "manual"),
      autoRespawnTimer: Math.max(0, p0?.autoRespawnTimer ?? 0),
      timerSeconds: this.matchTimeRemaining,
      suddenDeath: this.suddenDeath,
      killfeed: [...this.killfeed],
      scoreboard: this.buildScoreboard(),
      tutorialStep: this.tutorialStep,
      tutorialText: TUTORIAL_STEPS[Math.min(this.tutorialStep, TUTORIAL_STEPS.length - 1)],
      tutorialDone: this.tutorialDone,
      pointerLocked: this.pointerLocked,
      localSplitCount: this.lobby.mode === "local" ? this.fighters.filter((f) => f.isHuman).length : 1
    };
  }
  emitHud() {
    this.onHudUpdate?.(this.getHudSnapshot());
  }
  getDebugState() {
    const p0 = this.getHumanPlayer(0);
    const mappedScreen = this.screen === "results" ? "gameover" : this.screen === "playing" || this.screen === "paused" ? "playing" : "title";
    return {
      screen: mappedScreen,
      uiScreen: this.screen,
      score: p0?.eliminations ?? 0,
      lives: p0?.lives ?? this.lobby.rules.lives,
      arena: this.lobby.arena,
      mode: this.lobby.mode,
      player: {
        x: Math.round((p0?.pos.x ?? 0) * 100) / 100,
        y: Math.round((p0?.pos.y ?? 0) * 100) / 100,
        z: Math.round((p0?.pos.z ?? 0) * 100) / 100,
        hp: Math.round(p0?.health ?? 100),
        stun: Math.round(p0?.stun ?? 0),
        ko: Boolean(p0?.isKnockedOut),
        dead: Boolean(p0?.isDead)
      },
      matchTimeRemaining: Math.round(this.matchTimeRemaining)
    };
  }
};

// src/platform.ts
var memoryFallback = /* @__PURE__ */ new Map();
var DEFAULT_SETTINGS = {
  mouseSensitivity: 1,
  gamepadSensitivity: 1,
  invertY: false,
  masterVolume: 0.85,
  musicVolume: 0.55,
  sfxVolume: 0.9,
  graphicsQuality: "medium",
  permissionsAccepted: false
};
var DEFAULT_LOBBY = {
  mode: "ffa",
  arena: "space",
  playerColor: "red",
  playerSuit: "base",
  teamSize: 3,
  teamColors: { team1: "blue", team2: "orange" },
  botDifficulty: "soldado",
  localPlayerCount: 2,
  rules: {
    firearmsEnabled: true,
    meleeEnabled: true,
    damageLevel: "medium",
    lives: 3,
    instantDeath: false,
    respawnMode: "manual",
    matchTimeSeconds: 300
  }
};
var STORAGE_KEY = "ecab_prefs_v1";
async function loadPreferences() {
  let raw = null;
  try {
    if (window.pillowfort?.storage) {
      raw = await Promise.race([
        window.pillowfort.storage.get(STORAGE_KEY, void 0),
        new Promise((resolve) => setTimeout(() => resolve(null), 600))
      ]);
    } else {
      const str = window.localStorage.getItem(STORAGE_KEY);
      raw = str ? JSON.parse(str) : null;
    }
  } catch {
    raw = memoryFallback.get(STORAGE_KEY) ?? null;
  }
  const savedSettings = raw?.settings ?? {};
  const savedLobby = raw?.lobby ?? {};
  const savedRules = savedLobby.rules ?? {};
  return {
    settings: {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
      mouseSensitivity: Number.isFinite(savedSettings.mouseSensitivity) ? Math.min(3, Math.max(0.2, savedSettings.mouseSensitivity)) : DEFAULT_SETTINGS.mouseSensitivity,
      gamepadSensitivity: Number.isFinite(savedSettings.gamepadSensitivity) ? Math.min(3, Math.max(0.2, savedSettings.gamepadSensitivity)) : DEFAULT_SETTINGS.gamepadSensitivity,
      masterVolume: Number.isFinite(savedSettings.masterVolume) ? Math.min(1, Math.max(0, savedSettings.masterVolume)) : DEFAULT_SETTINGS.masterVolume,
      musicVolume: Number.isFinite(savedSettings.musicVolume) ? Math.min(1, Math.max(0, savedSettings.musicVolume)) : DEFAULT_SETTINGS.musicVolume,
      sfxVolume: Number.isFinite(savedSettings.sfxVolume) ? Math.min(1, Math.max(0, savedSettings.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume
    },
    lobby: {
      ...DEFAULT_LOBBY,
      ...savedLobby,
      teamColors: {
        ...DEFAULT_LOBBY.teamColors,
        ...savedLobby.teamColors ?? {}
      },
      rules: {
        ...DEFAULT_LOBBY.rules,
        ...savedRules,
        lives: Number.isFinite(savedRules.lives) ? Math.min(99, Math.max(1, Math.round(savedRules.lives))) : DEFAULT_LOBBY.rules.lives
      }
    }
  };
}
function savePreferences(settings, lobby) {
  const payload = { settings, lobby };
  memoryFallback.set(STORAGE_KEY, payload);
  try {
    if (window.pillowfort?.storage) {
      void window.pillowfort.storage.set(STORAGE_KEY, payload);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    }
  } catch {
  }
}
function setTouchGamepadActive(active, onLook) {
  if (!active) {
    window.pillowfort?.gamepad?.setControls(null);
    return;
  }
  window.pillowfort?.gamepad?.setControls({
    dpad: "wasd",
    a: { label: "Golpe", key: "J" },
    b: { label: "Salto", key: "Space" },
    x: { label: "Agarre", key: "K" },
    y: { label: "Arma", key: "E" },
    look: onLook
  });
}

// src/gamepadNav.ts
var GamepadMenuNavigator = class {
  root;
  callbacks;
  activeEl = null;
  lastFocusKey = null;
  prevButtons = /* @__PURE__ */ new Map();
  navHoldDir = null;
  navRepeatTimer = 0;
  screenCooldown = 0;
  usingGamepad = false;
  constructor(root, callbacks = {}) {
    this.root = root;
    this.callbacks = callbacks;
    window.addEventListener("pointermove", () => {
      if (this.usingGamepad) {
        this.usingGamepad = false;
        this.clearFocusVisual();
      }
    });
  }
  onScreenChanged(resetFocus = true) {
    this.screenCooldown = 0.22;
    this.navHoldDir = null;
    this.navRepeatTimer = 0;
    this.syncCurrentButtons();
    if (resetFocus) {
      this.activeEl = null;
      this.lastFocusKey = null;
    }
    if (this.usingGamepad) {
      this.restoreOrPickDefaultFocus();
    }
  }
  onContentRerendered() {
    if (!this.usingGamepad) return;
    this.restoreOrPickDefaultFocus();
  }
  update(dt, enabled) {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const activeGps = [];
    for (const g of gps) {
      if (g && g.connected) activeGps.push(g);
    }
    if (activeGps.length === 0) return;
    if (!enabled) {
      this.syncButtonsFromList(activeGps);
      return;
    }
    if (this.screenCooldown > 0) {
      this.screenCooldown = Math.max(0, this.screenCooldown - dt);
      this.syncButtonsFromList(activeGps);
      return;
    }
    let dir = null;
    let rightStickX = 0;
    const pressedNow = /* @__PURE__ */ new Map();
    const watchBtns = [0, 1, 4, 5, 9, 12, 13, 14, 15];
    for (const idx of watchBtns) pressedNow.set(idx, false);
    for (const gp of activeGps) {
      for (const idx of watchBtns) {
        if (gp.buttons[idx]?.pressed) pressedNow.set(idx, true);
      }
      const lx = gp.axes[0] ?? 0;
      const ly = gp.axes[1] ?? 0;
      const rx = gp.axes[2] ?? 0;
      if (Math.abs(rx) > 0.22) rightStickX += rx;
      if (!dir) {
        if (gp.buttons[12]?.pressed || ly < -0.5) dir = "up";
        else if (gp.buttons[13]?.pressed || ly > 0.5) dir = "down";
        else if (gp.buttons[14]?.pressed || lx < -0.5) dir = "left";
        else if (gp.buttons[15]?.pressed || lx > 0.5) dir = "right";
      }
    }
    if (Math.abs(rightStickX) > 0.22) {
      this.callbacks.onRotatePreview?.(rightStickX * dt);
    }
    const justPressed = (btn) => Boolean(pressedNow.get(btn)) && !Boolean(this.prevButtons.get(btn));
    if (dir) {
      this.usingGamepad = true;
      if (dir !== this.navHoldDir) {
        this.navHoldDir = dir;
        this.navRepeatTimer = 0.28;
        this.handleDirection(dir);
      } else {
        this.navRepeatTimer -= dt;
        if (this.navRepeatTimer <= 0) {
          this.navRepeatTimer = 0.13;
          this.handleDirection(dir);
        }
      }
    } else {
      this.navHoldDir = null;
      this.navRepeatTimer = 0;
    }
    if (justPressed(0)) {
      this.usingGamepad = true;
      if (!this.activeEl || !this.activeEl.isConnected) {
        this.restoreOrPickDefaultFocus();
      }
      if (this.activeEl && this.activeEl.isConnected) {
        this.lastFocusKey = this.getElementKey(this.activeEl);
        this.activeEl.click();
      }
    }
    if (justPressed(1)) {
      this.usingGamepad = true;
      const backBtn = this.root.querySelector(
        '[data-gp-back], [data-act="close"], [data-act="back"], [data-act="resume"], [data-act="menu"]'
      );
      backBtn?.click();
    }
    if (justPressed(4)) {
      this.usingGamepad = true;
      this.callbacks.onShoulderTab?.(-1);
    }
    if (justPressed(5)) {
      this.usingGamepad = true;
      this.callbacks.onShoulderTab?.(1);
    }
    if (justPressed(9)) {
      this.usingGamepad = true;
      const startBtn = this.root.querySelector(
        '[data-gp-start], [data-act="start"], [data-act="resume"], [data-act="confirm-draft"], [data-act="play"]'
      );
      startBtn?.click();
    }
    for (const [k, v] of pressedNow) {
      this.prevButtons.set(k, v);
    }
  }
  syncCurrentButtons() {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const active = [];
    for (const g of gps) if (g && g.connected) active.push(g);
    this.syncButtonsFromList(active);
  }
  syncButtonsFromList(activeGps) {
    const watchBtns = [0, 1, 4, 5, 9, 12, 13, 14, 15];
    for (const idx of watchBtns) {
      let down = false;
      for (const gp of activeGps) {
        if (gp.buttons[idx]?.pressed) {
          down = true;
          break;
        }
      }
      this.prevButtons.set(idx, down);
    }
  }
  getFocusableElements() {
    const overlays = this.root.querySelectorAll(".arcade-overlay");
    const scope = overlays.length > 0 ? overlays[overlays.length - 1] : this.root;
    const raw = scope.querySelectorAll(
      'button:not([disabled]):not(.disabled), input[type="range"]:not([disabled]), [data-gp-focusable="true"]'
    );
    const list = [];
    for (const el of raw) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 4 && rect.height > 4 && el.offsetParent !== null) {
        list.push(el);
      }
    }
    return list;
  }
  getElementKey(el) {
    const attrs = [
      "data-gp-id",
      "data-act",
      "data-tab",
      "data-mode",
      "data-arena",
      "data-color",
      "data-suit",
      "data-diff",
      "data-teamsize",
      "data-localcount",
      "data-draft-color",
      "data-set",
      "data-qual",
      "data-lives-delta"
    ];
    for (const a of attrs) {
      const v = el.getAttribute(a);
      if (v !== null) return `${a}:${v}`;
    }
    const rule = el.getAttribute("data-rule");
    if (rule) return `rule:${rule}:${el.getAttribute("data-val") ?? ""}`;
    return null;
  }
  restoreOrPickDefaultFocus() {
    const list = this.getFocusableElements();
    if (list.length === 0) {
      this.activeEl = null;
      return;
    }
    if (this.lastFocusKey) {
      const match = list.find((el) => this.getElementKey(el) === this.lastFocusKey);
      if (match) {
        this.setFocus(match);
        return;
      }
    }
    const preferred = list.find((el) => el.hasAttribute("data-gp-default")) ?? list.find((el) => el.classList.contains("active")) ?? list.find((el) => el.classList.contains("primary")) ?? list[0];
    this.setFocus(preferred);
  }
  handleDirection(dir) {
    const list = this.getFocusableElements();
    if (list.length === 0) return;
    if (!this.activeEl || !this.activeEl.isConnected || !list.includes(this.activeEl)) {
      this.restoreOrPickDefaultFocus();
      this.callbacks.onNavigateSfx?.();
      return;
    }
    if (this.activeEl instanceof HTMLInputElement && this.activeEl.type === "range" && (dir === "left" || dir === "right")) {
      const step = Number(this.activeEl.step) || 1;
      const min = Number(this.activeEl.min);
      const max = Number(this.activeEl.max);
      const cur = Number(this.activeEl.value);
      const next = Math.max(min, Math.min(max, cur + (dir === "right" ? step : -step)));
      if (next !== cur) {
        this.activeEl.value = String(Math.round(next * 1e3) / 1e3);
        this.activeEl.dispatchEvent(new Event("input", { bubbles: true }));
        this.callbacks.onNavigateSfx?.();
      }
      return;
    }
    const curRect = this.activeEl.getBoundingClientRect();
    const cx = curRect.left + curRect.width / 2;
    const cy = curRect.top + curRect.height / 2;
    let best = null;
    let bestScore = Infinity;
    for (const cand of list) {
      if (cand === this.activeEl) continue;
      const r = cand.getBoundingClientRect();
      const tx = r.left + r.width / 2;
      const ty = r.top + r.height / 2;
      const dx = tx - cx;
      const dy = ty - cy;
      let primary = 0;
      let secondary = 0;
      if (dir === "right") {
        if (dx <= 6) continue;
        primary = dx;
        secondary = Math.abs(dy);
      } else if (dir === "left") {
        if (dx >= -6) continue;
        primary = -dx;
        secondary = Math.abs(dy);
      } else if (dir === "down") {
        if (dy <= 6) continue;
        primary = dy;
        secondary = Math.abs(dx);
      } else {
        if (dy >= -6) continue;
        primary = -dy;
        secondary = Math.abs(dx);
      }
      const score = primary + secondary * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = cand;
      }
    }
    if (!best && list.length > 1) {
      const idx = list.indexOf(this.activeEl);
      const step = dir === "right" || dir === "down" ? 1 : -1;
      best = list[(idx + step + list.length) % list.length];
    }
    if (best && best !== this.activeEl) {
      this.setFocus(best);
      this.callbacks.onNavigateSfx?.();
    }
  }
  clearFocusVisual() {
    this.root.querySelectorAll(".gp-focus").forEach((el) => el.classList.remove("gp-focus"));
  }
  setFocus(el) {
    this.clearFocusVisual();
    this.activeEl = el;
    this.lastFocusKey = this.getElementKey(el);
    el.classList.add("gp-focus");
    el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }
};

// src/ui.ts
function formatTimer(seconds, unlimited) {
  if (unlimited) return "\u221E";
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}
var LOBBY_TABS = [
  { id: "mode", icon: "\u{1F579}\uFE0F", label: "Modo de Juego" },
  { id: "arena", icon: "\u{1F5FA}\uFE0F", label: "Selector de Arenas" },
  { id: "rules", icon: "\u2694\uFE0F", label: "Reglas de Combate" },
  { id: "character", icon: "\u{1F3A8}", label: "Personaje / Disfraces" }
];
var GameUI = class {
  root;
  engine;
  hudContainer = null;
  hudRefs = null;
  lastKillfeedSig = "";
  lastSplitCount = -1;
  lobbyTab = "mode";
  draggingPreview = false;
  lastDragX = 0;
  showActiveRulesModal = false;
  showPermissionsModal = false;
  draftTimerEl = null;
  lastDraftSig = "";
  gpNav;
  constructor(root, engine) {
    this.root = root;
    this.engine = engine;
    this.engine.onScreenChange = (s) => this.renderScreen(s);
    this.engine.onHudUpdate = (snap) => this.updateHud(snap);
    this.engine.onTeamDraftUpdate = (draft) => this.updateTeamDraftView(draft);
    this.gpNav = new GamepadMenuNavigator(this.root, {
      onShoulderTab: (dir) => {
        if (this.engine.screen !== "lobby" || this.showPermissionsModal) return;
        const idx = LOBBY_TABS.findIndex((t) => t.id === this.lobbyTab);
        const nextIdx = (idx + dir + LOBBY_TABS.length) % LOBBY_TABS.length;
        this.clickSfx();
        this.setLobbyTab(LOBBY_TABS[nextIdx].id);
      },
      onRotatePreview: (delta) => {
        if (this.engine.screen === "lobby" && this.lobbyTab === "character") {
          this.engine.lobbyPreviewYaw += delta * 2.8;
        }
      },
      onNavigateSfx: () => {
        this.engine.audio.unlock();
        this.engine.audio.playClick();
      }
    });
    window.addEventListener("pointermove", (e) => {
      if (!this.draggingPreview) return;
      const dx = e.clientX - this.lastDragX;
      this.lastDragX = e.clientX;
      this.engine.lobbyPreviewYaw += dx * 0.012;
    });
    window.addEventListener("pointerup", () => {
      this.draggingPreview = false;
    });
  }
  updateGamepadNav(dt) {
    const menusActive = this.engine.screen !== "playing" || this.showPermissionsModal;
    this.gpNav.update(dt, menusActive);
  }
  clickSfx() {
    this.engine.audio.unlock();
    this.engine.audio.playClick();
  }
  getConnectedGamepadCount() {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    let c = 0;
    for (const g of gps) if (g && g.connected) c++;
    return c;
  }
  setLobbyTab(tab) {
    this.lobbyTab = tab;
    this.engine.setLobbyCharacterPreviewVisible(tab === "character");
    this.renderLobby();
    this.gpNav.onContentRerendered();
  }
  launchFromLobby() {
    savePreferences(this.engine.settings, this.engine.lobby);
    if (this.engine.lobby.mode === "teams") {
      this.engine.startTeamColorDraft();
    } else {
      this.engine.startMatch();
    }
  }
  renderScreen(screen) {
    this.showActiveRulesModal = false;
    this.draggingPreview = false;
    this.draftTimerEl = null;
    this.lastDraftSig = "";
    if (screen === "title" && !this.engine.settings.permissionsAccepted) {
      this.showPermissionsModal = true;
    } else if (screen === "playing") {
      this.showPermissionsModal = false;
    }
    this.engine.setLobbyCharacterPreviewVisible(screen === "lobby" && this.lobbyTab === "character");
    setTouchGamepadActive(
      screen === "playing" && this.engine.lobby.mode !== "local",
      (dx, dy) => this.engine.handleTouchLook(dx, dy)
    );
    this.root.innerHTML = "";
    this.hudContainer = null;
    this.hudRefs = null;
    this.lastKillfeedSig = "";
    this.lastSplitCount = -1;
    switch (screen) {
      case "title":
        this.renderTitle();
        break;
      case "lobby":
        this.renderLobby();
        break;
      case "team_select":
        this.renderTeamSelect();
        break;
      case "settings":
        this.renderSettings();
        break;
      case "controls":
        this.renderControls();
        break;
      case "playing":
        this.renderPlayingHud();
        this.updateHud(this.engine.getHudSnapshot());
        break;
      case "paused":
        this.renderPauseMenu();
        break;
      case "results":
        this.renderResults();
        break;
    }
    if (this.showPermissionsModal && screen !== "playing") {
      this.appendPermissionsModal();
    }
    this.gpNav.onScreenChanged(true);
  }
  renderTitle() {
    const el = document.createElement("div");
    el.className = "title-screen";
    el.innerHTML = `
      <div class="logo-wrap">
        <div class="logo-badge">\xA1COMBATE RAGDOLL 3D!</div>
        <h1 class="logo-title">EPIC CRAZY<br/>ARMS BATTLES</h1>
        <p class="logo-sub">\xA1Brazos locos, armas absurdas y noqueos \xE9picos!</p>
      </div>
      <div class="title-menu interactive">
        <button class="arc-btn primary" data-act="play" data-gp-default>Jugar / Crear Partida</button>
        <div class="title-menu-row">
          <button class="arc-btn blue" data-act="practice">Modo Pr\xE1ctica</button>
          <button class="arc-btn purple" data-act="tutorial">Tutorial</button>
        </div>
        <div class="title-menu-row">
          <button class="arc-btn yellow sm" data-act="settings">Configuraci\xF3n General</button>
          <button class="arc-btn sm" data-act="controls">Controles</button>
        </div>
        <button class="arc-btn sm" style="background:linear-gradient(180deg,#334155,#1e293b);" data-act="permissions">
          \u{1F512} Permisos y Seguridad del Navegador
        </button>
        <div class="gp-bar-hint">\u{1F3AE} Compatible con Mando en men\xFAs (Stick/D-Pad \u2022 A Aceptar \u2022 B Volver)</div>
      </div>
    `;
    el.querySelector('[data-act="play"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.setScreen("lobby");
    });
    el.querySelector('[data-act="practice"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.lobby.mode = "practice";
      this.lobbyTab = "mode";
      this.engine.setScreen("lobby");
    });
    el.querySelector('[data-act="tutorial"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.startMatch("tutorial", "dojo");
    });
    el.querySelector('[data-act="settings"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.setScreen("settings");
    });
    el.querySelector('[data-act="controls"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.setScreen("controls");
    });
    el.querySelector('[data-act="permissions"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.showPermissionsModal = true;
      this.renderScreen(this.engine.screen);
    });
    this.root.appendChild(el);
  }
  appendPermissionsModal() {
    const overlay = document.createElement("div");
    overlay.className = "arcade-overlay";
    overlay.innerHTML = `
      <div class="arcade-panel" style="width:min(680px,95vw);">
        <div class="arcade-panel-header" style="background:linear-gradient(90deg,#16a34a,#0284c7);">
          <h2 class="arcade-panel-title">\u{1F512} Permisos del Navegador y Seguridad</h2>
          <button class="arc-btn red sm" data-act="close-perm" data-gp-back>\u2715</button>
        </div>
        <div class="arcade-panel-body">
          <div class="perm-badge-safe">
            \u2705 100% Seguro y Local: Este juego se ejecuta completamente en tu navegador.
            NO solicita c\xE1mara, micr\xF3fono, ubicaci\xF3n ni acceso a tus archivos, y NO env\xEDa datos personales.
          </div>
          <div class="perm-list">
            <div class="perm-item">
              <strong>\u{1F5B1}\uFE0F Bloqueo de Puntero (Pointer Lock)</strong>
              Permite mover la c\xE1mara en 1\xAA persona libremente sin que el rat\xF3n salga de la ventana. Puedes bloquearlo o liberarlo en cualquier momento con la tecla <b>L</b>, bot\xF3n <b>Select</b> (mando) o el bot\xF3n en pantalla.
            </div>
            <div class="perm-item">
              <strong>\u{1F50A} Audio del Navegador</strong>
              Necesita un clic inicial para activar la m\xFAsica arcade y los efectos de sonido locales (Web Audio API).
            </div>
            <div class="perm-item">
              <strong>\u{1F3AE} Mandos / Gamepad API</strong>
              Detecta controles conectados por USB o Bluetooth para navegar por todos los men\xFAs y jugar en pantalla dividida.
            </div>
            <div class="perm-item">
              <strong>\u{1F5A5}\uFE0F Pantalla Completa (Opcional)</strong>
              Oculta las barras del navegador para jugar sin distracciones. Se puede salir en cualquier momento con <b>ESC</b>.
            </div>
          </div>
          <div style="font-size:0.82rem;color:#cbd5e1;">
            Por seguridad del navegador, el puntero y la pantalla completa solo se activan cuando t\xFA haces clic o pulsas el acceso directo.
          </div>
        </div>
        <div class="arcade-panel-footer">
          <button class="arc-btn blue sm" data-act="perm-fullscreen">\u{1F5A5}\uFE0F Activar Pantalla Completa</button>
          <button class="arc-btn primary sm" data-act="perm-accept" data-gp-default>\u2705 Entendido, Activar Audio y Jugar</button>
        </div>
      </div>
    `;
    const acceptAndClose = () => {
      this.clickSfx();
      this.engine.settings.permissionsAccepted = true;
      savePreferences(this.engine.settings, this.engine.lobby);
      this.showPermissionsModal = false;
      overlay.remove();
      this.gpNav.onScreenChanged(true);
    };
    overlay.querySelector('[data-act="perm-accept"]')?.addEventListener("click", acceptAndClose);
    overlay.querySelector('[data-act="close-perm"]')?.addEventListener("click", acceptAndClose);
    overlay.querySelector('[data-act="perm-fullscreen"]')?.addEventListener("click", () => {
      this.clickSfx();
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {
        });
      }
      acceptAndClose();
    });
    this.root.appendChild(overlay);
  }
  renderLobby() {
    const l = this.engine.lobby;
    const r = l.rules;
    const gpCount = this.getConnectedGamepadCount();
    const activeArena = ARENAS.find((a) => a.id === l.arena) ?? ARENAS[0];
    const modeLabels = {
      ffa: "Todos contra Todos",
      teams: `Equipos ${l.teamSize}v${l.teamSize}`,
      practice: "Pr\xE1ctica vs Bots",
      local: `Local (${l.localPlayerCount}J)`,
      tutorial: "Tutorial"
    };
    let stageHtml = "";
    if (this.lobbyTab === "mode") {
      const modeCards = [
        {
          id: "ffa",
          icon: "\u2694\uFE0F",
          title: "Todos contra Todos (FFA)",
          desc: "Batalla ca\xF3tica individual: cada luchador pelea por su cuenta hasta quedar en pie."
        },
        {
          id: "teams",
          icon: "\u{1F6E1}\uFE0F",
          title: `Equipos (${l.teamSize}v${l.teamSize})`,
          desc: "Escuadrones con selecci\xF3n de color por Capit\xE1n antes de iniciar para distinguir aliados y rivales."
        },
        {
          id: "practice",
          icon: "\u{1F916}",
          title: "Pr\xE1ctica vs Bots",
          desc: "Entrena armas, agarres y noqueos frente a bots con dificultad ajustable."
        },
        {
          id: "local",
          icon: "\u{1F3AE}",
          title: "Multijugador Local",
          desc: "Pantalla dividida para 2 a 4 jugadores en el mismo equipo usando mandos (Gamepad API)."
        }
      ];
      let subOptions = "";
      if (l.mode === "teams") {
        subOptions = `
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="rule-label">Tama\xF1o de equipo:</span>
            ${[1, 2, 3, 4, 5].map((n) => `<button class="chip ${l.teamSize === n ? "active" : ""}" data-teamsize="${n}">${n}v${n}</button>`).join("")}
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="rule-label">Dificultad Bots:</span>
            ${BOT_DIFFICULTIES.map(
          (d) => `<button class="chip ${l.botDifficulty === d.id ? "active" : ""}" data-diff="${d.id}">${d.name}</button>`
        ).join("")}
          </div>
        `;
      } else if (l.mode === "local") {
        subOptions = `
          <div style="font-weight:700;font-size:0.9rem;color:#7dd3fc;">
            \u{1F3AE} Mandos detectados: <b style="color:var(--c-yellow)">${gpCount}</b> (Exclusivo con mandos / Gamepad API)
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="rule-label">Jugadores pantalla dividida:</span>
            ${[2, 3, 4].map((n) => `<button class="chip ${l.localPlayerCount === n ? "active" : ""}" data-localcount="${n}">${n} Jugadores</button>`).join("")}
          </div>
        `;
      } else {
        subOptions = `
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="rule-label">Dificultad de Bots:</span>
            ${BOT_DIFFICULTIES.map(
          (d) => `<button class="chip ${l.botDifficulty === d.id ? "active" : ""}" data-diff="${d.id}">${d.name}</button>`
        ).join("")}
          </div>
        `;
      }
      stageHtml = `
        <div class="mode-cards-grid">
          ${modeCards.map(
        (m) => `
              <button class="mode-card ${l.mode === m.id ? "active" : ""}" data-mode="${m.id}" ${l.mode === m.id ? "data-gp-default" : ""}>
                <div class="mode-card-head">
                  <span class="mode-card-title">${m.icon} ${m.title}</span>
                  ${l.mode === m.id ? `<span class="chip active" style="pointer-events:none;">SELECCIONADO</span>` : ""}
                </div>
                <div class="mode-card-desc">${m.desc}</div>
              </button>`
      ).join("")}
        </div>
        <div class="mode-subpanel">${subOptions}</div>
      `;
    } else if (this.lobbyTab === "arena") {
      stageHtml = `
        <div class="arena-showcase-grid">
          ${ARENAS.map((a) => {
        const previewUrl = this.engine.arenaPreviews[a.id];
        const isSel = l.arena === a.id;
        return `
              <button class="arena-big-card ${isSel ? "active" : ""}" data-arena="${a.id}" ${isSel ? "data-gp-default" : ""}>
                ${previewUrl ? `<img class="arena-preview-img" src="${previewUrl}" alt="${a.name}" />` : `<div class="arena-preview-img" style="background:linear-gradient(135deg,#${a.skyColor.toString(16).padStart(6, "0")},#${a.fogColor.toString(16).padStart(6, "0")});"></div>`}
                ${isSel ? `<div class="arena-selected-pill">\u2713 SELECCIONADA</div>` : ""}
                <div class="arena-card-scrim">
                  <div class="arena-card-title" style="font-size:1.25rem;margin-bottom:4px;">${a.name}</div>
                  <div class="arena-card-desc" style="font-size:0.86rem;">${a.desc}</div>
                </div>
              </button>
            `;
      }).join("")}
        </div>
      `;
    } else if (this.lobbyTab === "rules") {
      stageHtml = `
        <div class="rules-stage-grid">
          <div class="rule-card-big">
            <div class="rule-card-title">\u{1F52B} Armas de Fuego</div>
            <div class="chip-grid">
              <button class="chip ${r.firearmsEnabled ? "active" : ""}" data-rule="firearms" data-val="1" data-gp-default>ON</button>
              <button class="chip ${!r.firearmsEnabled ? "active" : ""}" data-rule="firearms" data-val="0">OFF</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">\u{1F373} Armas Blancas</div>
            <div class="chip-grid">
              <button class="chip ${r.meleeEnabled ? "active" : ""}" data-rule="melee" data-val="1">ON</button>
              <button class="chip ${!r.meleeEnabled ? "active" : ""}" data-rule="melee" data-val="0">OFF</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">\u{1F4A5} Nivel de Da\xF1o</div>
            <div class="chip-grid">
              <button class="chip ${r.damageLevel === "low" ? "active" : ""}" data-rule="dmg" data-val="low">Bajo</button>
              <button class="chip ${r.damageLevel === "medium" ? "active" : ""}" data-rule="dmg" data-val="medium">Medio</button>
              <button class="chip ${r.damageLevel === "high" ? "active" : ""}" data-rule="dmg" data-val="high">Alto</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">\u2764\uFE0F Vidas (1 - 99): <span style="color:#fff;">${r.lives}</span></div>
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="chip" data-lives-delta="-1">-1</button>
              <input type="range" min="1" max="99" value="${r.lives}" data-rule="lives" style="width:100%" />
              <button class="chip" data-lives-delta="1">+1</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">\u2620\uFE0F Muerte Instant\xE1nea</div>
            <div class="chip-grid">
              <button class="chip ${r.instantDeath ? "active" : ""}" data-rule="instant" data-val="1">ON</button>
              <button class="chip ${!r.instantDeath ? "active" : ""}" data-rule="instant" data-val="0">OFF</button>
            </div>
          </div>
          <div class="rule-card-big">
            <div class="rule-card-title">\u{1F504} Reaparici\xF3n</div>
            <div class="chip-grid">
              <button class="chip ${r.respawnMode === "manual" ? "active" : ""}" data-rule="respawn" data-val="manual">Manual</button>
              <button class="chip ${r.respawnMode === "auto" ? "active" : ""}" data-rule="respawn" data-val="auto">Autom\xE1tica</button>
            </div>
          </div>
          <div class="rule-card-big wide">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
              <div class="rule-card-title" style="margin:0;">\u23F1\uFE0F Tiempo de Partida</div>
              ${!r.firearmsEnabled && !r.meleeEnabled ? `<span style="font-size:0.88rem;color:#fde047;font-weight:700;">\u{1F94A} \xA1Modo Pu\xF1o Limpio activado! (Sin armas)</span>` : ""}
            </div>
            <div class="chip-grid">
              ${[
        [60, "1 Min."],
        [300, "5 Min."],
        [600, "10 Min."],
        [900, "15 Min."],
        [1200, "20 Min."],
        [0, "Sin Tiempo"]
      ].map(
        ([sec, label]) => `<button class="chip ${r.matchTimeSeconds === sec ? "active" : ""}" data-rule="time" data-val="${sec}">${label}</button>`
      ).join("")}
            </div>
          </div>
        </div>
      `;
    } else {
      const isTeams = l.mode === "teams";
      stageHtml = `
        <div class="char-stage-grid">
          <div class="char-3d-stage" id="preview-drag">
            <div class="lobby-drag-hint">\u2194 Arrastra (o usa Stick Derecho) para rotar tu personaje</div>
            <div class="hud-pill" style="font-size:0.9rem;">
              ${PLAYER_SUITS.find((s) => s.id === l.playerSuit)?.name ?? "Cuerpo base"}
            </div>
          </div>
          <div class="char-options-panel">
            <div>
              <div class="sec-title" style="font-size:1.2rem;">\u{1F3A8} Color Gomoso</div>
              ${isTeams ? `<div class="team-lock-banner">
                      \u{1F6E1}\uFE0F <b>Modo Equipos activo:</b> el color de todo tu equipo lo elige tu <b>Capit\xE1n</b> en la pantalla previa al combate para evitar confusiones. Aqu\xED puedes personalizar libremente tu <b>disfraz</b>.
                    </div>` : `<div class="swatch-row" style="gap:12px;">
                      ${PLAYER_COLORS.map(
        (c) => `<button class="swatch lg ${l.playerColor === c.id ? "active" : ""}" data-color="${c.id}" title="${c.name}" style="background:${c.css}" ${l.playerColor === c.id ? "data-gp-default" : ""}></button>`
      ).join("")}
                    </div>`}
            </div>
            <div>
              <div class="sec-title" style="font-size:1.2rem;">\u{1F3AD} Traje / Disfraz</div>
              <div class="suit-cards-grid">
                ${PLAYER_SUITS.map(
        (s) => `<button class="suit-card ${l.playerSuit === s.id ? "active" : ""}" data-suit="${s.id}" ${isTeams && l.playerSuit === s.id ? "data-gp-default" : ""}>${s.name}</button>`
      ).join("")}
              </div>
            </div>
          </div>
        </div>
      `;
    }
    const tabIdx = LOBBY_TABS.findIndex((t) => t.id === this.lobbyTab);
    const nextTab = LOBBY_TABS[(tabIdx + 1) % LOBBY_TABS.length];
    const el = document.createElement("div");
    el.className = `lobby-shell ${this.lobbyTab === "character" ? "char-view" : ""}`;
    el.innerHTML = `
      <div class="lobby-header">
        <button class="arc-btn red sm" data-act="back" data-gp-back>\u2190 Volver</button>
        <div class="hud-pill" style="font-size:1.2rem;color:var(--c-yellow)">
          SALA DE PREPARACI\xD3N <span style="font-size:0.78rem;color:#cbd5e1;font-family:var(--font-body);">(LB / RB cambian de vista)</span>
        </div>
        <button class="arc-btn yellow sm" data-act="settings">\u2699\uFE0F Ajustes</button>
      </div>

      <div class="lobby-tabs">
        ${LOBBY_TABS.map(
      (t) => `
          <button class="lobby-tab ${this.lobbyTab === t.id ? "active" : ""}" data-tab="${t.id}">
            <span>${t.icon}</span><span>${t.label}</span>
          </button>`
    ).join("")}
      </div>

      <div class="lobby-stage">${stageHtml}</div>

      <div class="lobby-footer">
        <div class="lobby-summary-pills">
          <div class="summary-badge">Modo: <b>${modeLabels[l.mode]}</b></div>
          <div class="summary-badge">Arena: <b>${activeArena.name}</b></div>
          <div class="summary-badge">Vidas: <b>${r.lives}</b></div>
        </div>
        <div style="display:flex;gap:10px;align-items:center;">
          <button class="arc-btn blue sm" data-act="next-tab">Ir a ${nextTab.label} \u2192</button>
          <button class="arc-btn primary" data-act="start" data-gp-start>
            ${l.mode === "teams" ? "\u{1F6E1}\uFE0F ELEGIR COLORES Y JUGAR" : "\u2694\uFE0F \xA1INICIAR BATALLA!"}
          </button>
        </div>
      </div>
    `;
    const dragZone = el.querySelector("#preview-drag");
    dragZone?.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      this.draggingPreview = true;
      this.lastDragX = e.clientX;
    });
    el.querySelectorAll("[data-tab]").forEach(
      (btn) => btn.addEventListener("click", () => {
        this.clickSfx();
        this.setLobbyTab(btn.getAttribute("data-tab"));
      })
    );
    el.querySelector('[data-act="next-tab"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.setLobbyTab(nextTab.id);
    });
    el.querySelector('[data-act="back"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.setScreen("title");
    });
    el.querySelector('[data-act="settings"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.setScreen("settings");
    });
    el.querySelector('[data-act="start"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.launchFromLobby();
    });
    el.querySelectorAll("[data-color]").forEach(
      (btn) => btn.addEventListener("click", () => {
        this.clickSfx();
        l.playerColor = btn.getAttribute("data-color");
        this.engine.refreshLobbyPreview();
        savePreferences(this.engine.settings, l);
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll("[data-suit]").forEach(
      (btn) => btn.addEventListener("click", () => {
        this.clickSfx();
        l.playerSuit = btn.getAttribute("data-suit");
        this.engine.refreshLobbyPreview();
        savePreferences(this.engine.settings, l);
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll("[data-mode]").forEach(
      (btn) => btn.addEventListener("click", () => {
        this.clickSfx();
        l.mode = btn.getAttribute("data-mode");
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll("[data-teamsize]").forEach(
      (btn) => btn.addEventListener("click", () => {
        this.clickSfx();
        l.teamSize = Number(btn.getAttribute("data-teamsize"));
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll("[data-diff]").forEach(
      (btn) => btn.addEventListener("click", () => {
        this.clickSfx();
        l.botDifficulty = btn.getAttribute("data-diff");
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll("[data-localcount]").forEach(
      (btn) => btn.addEventListener("click", () => {
        this.clickSfx();
        l.localPlayerCount = Number(btn.getAttribute("data-localcount"));
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll("[data-arena]").forEach(
      (btn) => btn.addEventListener("click", () => {
        this.clickSfx();
        l.arena = btn.getAttribute("data-arena");
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll("[data-rule]").forEach((node) => {
      const rule = node.getAttribute("data-rule");
      if (rule === "lives") {
        node.addEventListener("input", () => {
          r.lives = Number(node.value);
          this.renderLobby();
          this.gpNav.onContentRerendered();
        });
      } else {
        node.addEventListener("click", () => {
          this.clickSfx();
          const val = node.getAttribute("data-val") ?? "";
          if (rule === "firearms") r.firearmsEnabled = val === "1";
          if (rule === "melee") r.meleeEnabled = val === "1";
          if (rule === "dmg") r.damageLevel = val;
          if (rule === "instant") r.instantDeath = val === "1";
          if (rule === "respawn") r.respawnMode = val;
          if (rule === "time") r.matchTimeSeconds = Number(val);
          this.renderLobby();
          this.gpNav.onContentRerendered();
        });
      }
    });
    el.querySelectorAll("[data-lives-delta]").forEach(
      (btn) => btn.addEventListener("click", () => {
        this.clickSfx();
        r.lives = Math.max(1, Math.min(99, r.lives + Number(btn.getAttribute("data-lives-delta"))));
        this.renderLobby();
        this.gpNav.onContentRerendered();
      })
    );
    this.root.innerHTML = "";
    this.root.appendChild(el);
  }
  renderTeamSelect() {
    const draft = this.engine.teamDraft;
    const cap1 = draft.captains.find((c) => c.team === 1);
    const cap2 = draft.captains.find((c) => c.team === 2);
    const c1Def = cap1?.color ? getColorDef(cap1.color) : null;
    const c2Def = cap2?.color ? getColorDef(cap2.color) : null;
    this.lastDraftSig = `${cap1?.color ?? "none"}|${cap1?.confirmed}|${cap2?.color ?? "none"}|${cap2?.confirmed}`;
    const el = document.createElement("div");
    el.className = "draft-screen";
    el.innerHTML = `
      <div style="width:min(880px,95vw);display:flex;align-items:center;justify-content:space-between;gap:12px;">
        <button class="arc-btn red sm" data-act="back" data-gp-back>\u2190 Volver</button>
        <div style="text-align:center;">
          <div class="logo-badge" style="margin-bottom:4px;">SELECCI\xD3N DE CAPITANES</div>
          <h2 class="arcade-panel-title" style="font-size:clamp(1.3rem,2.5vw,1.9rem);">Elige el Color de tu Equipo</h2>
        </div>
        <div class="hud-pill hud-timer" id="draft-timer">${Math.ceil(draft.timeRemaining)}s</div>
      </div>

      <div class="draft-captains">
        <div class="draft-card" style="border-color:${c1Def ? c1Def.css : "var(--c-yellow)"};">
          <div class="sec-title" style="margin:0;font-size:1.2rem;">\u{1F451} ${cap1?.label ?? "Equipo 1"}</div>
          <div style="width:68px;height:68px;border-radius:50%;border:4px solid var(--c-ink);background:${c1Def ? c1Def.css : "#332a57"};box-shadow:0 4px 0 var(--c-ink);"></div>
          <div style="font-weight:700;font-size:1rem;">
            ${c1Def ? `Color elegido: <b style="color:${c1Def.css}">${c1Def.name}</b>` : "Esperando tu elecci\xF3n..."}
          </div>
          <div style="font-size:0.82rem;color:#cbd5e1;">
            Todos tus aliados usar\xE1n este color (conservando su disfraz).
          </div>
        </div>

        <div class="draft-card" style="border-color:${c2Def ? c2Def.css : "rgba(255,255,255,0.2)"};">
          <div class="sec-title" style="margin:0;font-size:1.2rem;">\u{1F916} ${cap2?.label ?? "Equipo 2"}</div>
          <div style="width:68px;height:68px;border-radius:50%;border:4px solid var(--c-ink);background:${c2Def ? c2Def.css : "#332a57"};box-shadow:0 4px 0 var(--c-ink);"></div>
          <div style="font-weight:700;font-size:1rem;">
            ${c2Def ? `Bloque\xF3: <b style="color:${c2Def.css}">${c2Def.name}</b> \u{1F512}` : "Eligiendo color rival..."}
          </div>
          <div style="font-size:0.82rem;color:#cbd5e1;">
            Los colores elegidos se bloquean al instante para evitar solapamientos.
          </div>
        </div>
      </div>

      <div class="draft-swatches">
        ${PLAYER_COLORS.map((c) => {
      const lockedByOther = cap2?.color === c.id;
      const selectedByMe = cap1?.color === c.id;
      return `
            <button
              class="draft-color-btn ${selectedByMe ? "selected" : ""} ${lockedByOther ? "locked-other" : ""}"
              data-draft-color="${c.id}"
              style="background:${c.css};"
              ${lockedByOther ? "disabled" : ""}
              ${selectedByMe || !cap1?.color && !lockedByOther && c.id === "blue" ? "data-gp-default" : ""}
            >
              ${c.name}
              <span class="draft-lock-tag">
                ${selectedByMe ? "\u2713 TU EQUIPO" : lockedByOther ? "\u{1F512} BLOQUEADO (RIVAL)" : "DISPONIBLE"}
              </span>
            </button>
          `;
    }).join("")}
      </div>

      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center;">
        <button class="arc-btn primary" data-act="confirm-draft" data-gp-start>
          ${cap1?.color ? "\u2705 Confirmar Color e Iniciar Batalla" : "\u{1F3B2} Elegir Autom\xE1tico e Iniciar"}
        </button>
      </div>
    `;
    el.querySelector('[data-act="back"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.setScreen("lobby");
    });
    el.querySelectorAll("[data-draft-color]").forEach(
      (btn) => btn.addEventListener("click", () => {
        const col = btn.getAttribute("data-draft-color");
        this.engine.pickTeamCaptainColor(1, col);
      })
    );
    el.querySelector('[data-act="confirm-draft"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.confirmTeamCaptainPick(1);
    });
    this.root.innerHTML = "";
    this.root.appendChild(el);
    this.draftTimerEl = el.querySelector("#draft-timer");
    this.gpNav.onContentRerendered();
  }
  updateTeamDraftView(draft) {
    if (this.engine.screen !== "team_select") return;
    const cap1 = draft.captains.find((c) => c.team === 1);
    const cap2 = draft.captains.find((c) => c.team === 2);
    const sig = `${cap1?.color ?? "none"}|${cap1?.confirmed}|${cap2?.color ?? "none"}|${cap2?.confirmed}`;
    if (sig !== this.lastDraftSig) {
      this.renderTeamSelect();
      return;
    }
    if (this.draftTimerEl) {
      this.draftTimerEl.textContent = `${Math.ceil(draft.timeRemaining)}s`;
    }
  }
  renderSettings() {
    const s = this.engine.settings;
    const el = document.createElement("div");
    el.className = "arcade-overlay";
    el.innerHTML = `
      <div class="arcade-panel">
        <div class="arcade-panel-header">
          <h2 class="arcade-panel-title">Configuraci\xF3n General</h2>
          <button class="arc-btn red sm" data-act="close" data-gp-back>\u2715</button>
        </div>
        <div class="arcade-panel-body">
          <div class="setting-row">
            <span>Sensibilidad Rat\xF3n (${s.mouseSensitivity.toFixed(1)}x)</span>
            <input type="range" min="0.2" max="2.5" step="0.1" value="${s.mouseSensitivity}" data-set="mouse" data-gp-default />
          </div>
          <div class="setting-row">
            <span>Sensibilidad Mando (${s.gamepadSensitivity.toFixed(1)}x)</span>
            <input type="range" min="0.2" max="2.5" step="0.1" value="${s.gamepadSensitivity}" data-set="gp" />
          </div>
          <div class="setting-row">
            <span>Invertir Eje Y</span>
            <button class="chip ${s.invertY ? "active" : ""}" data-set="invertY">${s.invertY ? "ON" : "OFF"}</button>
          </div>
          <div class="setting-row">
            <span>Volumen Maestro (${Math.round(s.masterVolume * 100)}%)</span>
            <input type="range" min="0" max="1" step="0.05" value="${s.masterVolume}" data-set="master" />
          </div>
          <div class="setting-row">
            <span>Volumen M\xFAsica (${Math.round(s.musicVolume * 100)}%)</span>
            <input type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" data-set="music" />
          </div>
          <div class="setting-row">
            <span>Volumen Efectos SFX (${Math.round(s.sfxVolume * 100)}%)</span>
            <input type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" data-set="sfx" />
          </div>
          <div class="setting-row">
            <span>Calidad Gr\xE1fica</span>
            <div class="chip-grid">
              <button class="chip ${s.graphicsQuality === "low" ? "active" : ""}" data-qual="low">Baja</button>
              <button class="chip ${s.graphicsQuality === "medium" ? "active" : ""}" data-qual="medium">Media</button>
              <button class="chip ${s.graphicsQuality === "high" ? "active" : ""}" data-qual="high">Alta</button>
            </div>
          </div>
          <div class="setting-row">
            <span>Pantalla Completa y Permisos</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="arc-btn blue sm" data-act="fullscreen">Pantalla Completa</button>
              <button class="arc-btn sm" style="background:#334155;" data-act="permissions">\u{1F512} Permisos</button>
            </div>
          </div>
        </div>
        <div class="arcade-panel-footer">
          <button class="arc-btn primary sm" data-act="close">Guardar y Volver</button>
        </div>
      </div>
    `;
    el.querySelectorAll('[data-act="close"]').forEach(
      (b) => b.addEventListener("click", () => {
        this.clickSfx();
        savePreferences(this.engine.settings, this.engine.lobby);
        this.engine.setScreen(this.engine.previousScreenBeforeModal);
      })
    );
    el.querySelector('[data-act="fullscreen"]')?.addEventListener("click", () => {
      this.clickSfx();
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {
        });
      } else {
        void document.exitFullscreen?.().catch(() => {
        });
      }
    });
    el.querySelector('[data-act="permissions"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.showPermissionsModal = true;
      this.renderScreen(this.engine.screen);
    });
    el.querySelector('[data-set="invertY"]')?.addEventListener("click", () => {
      this.clickSfx();
      s.invertY = !s.invertY;
      this.renderSettings();
      this.gpNav.onContentRerendered();
    });
    el.querySelectorAll("[data-qual]").forEach(
      (b) => b.addEventListener("click", () => {
        this.clickSfx();
        s.graphicsQuality = b.getAttribute("data-qual");
        this.engine.applyGraphicsQuality();
        this.renderSettings();
        this.gpNav.onContentRerendered();
      })
    );
    el.querySelectorAll("input[data-set]").forEach(
      (inp) => inp.addEventListener("input", () => {
        const key = inp.getAttribute("data-set");
        const val = Number(inp.value);
        if (key === "mouse") s.mouseSensitivity = val;
        if (key === "gp") s.gamepadSensitivity = val;
        if (key === "master") s.masterVolume = val;
        if (key === "music") s.musicVolume = val;
        if (key === "sfx") s.sfxVolume = val;
        this.engine.audio.updateSettings(s);
        const label = inp.previousElementSibling;
        if (label) {
          if (key === "mouse") label.textContent = `Sensibilidad Rat\xF3n (${s.mouseSensitivity.toFixed(1)}x)`;
          if (key === "gp") label.textContent = `Sensibilidad Mando (${s.gamepadSensitivity.toFixed(1)}x)`;
          if (key === "master") label.textContent = `Volumen Maestro (${Math.round(s.masterVolume * 100)}%)`;
          if (key === "music") label.textContent = `Volumen M\xFAsica (${Math.round(s.musicVolume * 100)}%)`;
          if (key === "sfx") label.textContent = `Volumen Efectos SFX (${Math.round(s.sfxVolume * 100)}%)`;
        }
      })
    );
    this.root.innerHTML = "";
    this.root.appendChild(el);
  }
  renderControls() {
    const el = document.createElement("div");
    el.className = "arcade-overlay";
    el.innerHTML = `
      <div class="arcade-panel">
        <div class="arcade-panel-header">
          <h2 class="arcade-panel-title">Controles del Juego</h2>
          <button class="arc-btn red sm" data-act="close" data-gp-back>\u2715</button>
        </div>
        <div class="arcade-panel-body">
          <div class="sec-title">Teclado y Rat\xF3n (PC)</div>
          <div class="rules-grid">
            <div class="rule-item"><span class="rule-label">WASD</span><span>Moverse</span></div>
            <div class="rule-item"><span class="rule-label">Rat\xF3n</span><span>C\xE1mara en 1\xAA Persona</span></div>
            <div class="rule-item"><span class="rule-label">Espacio</span><span>Saltar / Revivir / Levantarse (Noqueo)</span></div>
            <div class="rule-item"><span class="rule-label">Shift / Ctrl o C</span><span>Correr / Agacharse</span></div>
            <div class="rule-item"><span class="rule-label">Clic Izquierdo</span><span>Golpear / Disparar / Lanzar rival</span></div>
            <div class="rule-item"><span class="rule-label">Clic Derecho</span><span>Agarrar rival / Golpe cargado</span></div>
            <div class="rule-item"><span class="rule-label">Tecla E / Tecla G</span><span>Recoger arma / Lanzar arma</span></div>
            <div class="rule-item"><span class="rule-label">Tecla L</span><span>Bloquear / Desbloquear Rat\xF3n</span></div>
            <div class="rule-item"><span class="rule-label">Tab / ESC</span><span>Puntuaciones / Pausa</span></div>
          </div>
          <div class="sec-title">Mandos / Gamepads (Men\xFAs y Partida 1-4 Jugadores)</div>
          <div class="rules-grid">
            <div class="rule-item"><span class="rule-label">Stick Izq / D-Pad</span><span>Moverse / Navegar men\xFAs</span></div>
            <div class="rule-item"><span class="rule-label">Stick Derecho</span><span>Girar c\xE1mara / Rotar personaje</span></div>
            <div class="rule-item"><span class="rule-label">R2 / L2</span><span>Atacar-Disparar / Agarrar</span></div>
            <div class="rule-item"><span class="rule-label">A / B / X / Y</span><span>Saltar-Revivir / Agachar / Recoger / Lanzar</span></div>
            <div class="rule-item"><span class="rule-label">LB / RB</span><span>Cambiar de vista en Lobby</span></div>
            <div class="rule-item"><span class="rule-label">Select / Start</span><span>Bloquear Rat\xF3n / Pausa</span></div>
          </div>
        </div>
        <div class="arcade-panel-footer">
          <button class="arc-btn primary sm" data-act="close" data-gp-default>\xA1Entendido!</button>
        </div>
      </div>
    `;
    el.querySelectorAll('[data-act="close"]').forEach(
      (b) => b.addEventListener("click", () => {
        this.clickSfx();
        this.engine.setScreen(this.engine.previousScreenBeforeModal);
      })
    );
    this.root.innerHTML = "";
    this.root.appendChild(el);
  }
  renderPauseMenu() {
    const r = this.engine.lobby.rules;
    const el = document.createElement("div");
    el.className = "arcade-overlay";
    el.innerHTML = `
      <div class="arcade-panel" style="width:min(460px,94vw);">
        <div class="arcade-panel-header">
          <h2 class="arcade-panel-title">PAUSA</h2>
        </div>
        <div class="arcade-panel-body">
          ${this.showActiveRulesModal ? `<div class="rules-grid">
                  <div class="rule-item"><span class="rule-label">Armas de Fuego</span><b>${r.firearmsEnabled ? "ON" : "OFF"}</b></div>
                  <div class="rule-item"><span class="rule-label">Armas Blancas</span><b>${r.meleeEnabled ? "ON" : "OFF"}</b></div>
                  <div class="rule-item"><span class="rule-label">Da\xF1o</span><b>${r.damageLevel === "low" ? "Bajo" : r.damageLevel === "high" ? "Alto" : "Medio"}</b></div>
                  <div class="rule-item"><span class="rule-label">Vidas</span><b>${r.lives}</b></div>
                  <div class="rule-item"><span class="rule-label">Muerte Instant\xE1nea</span><b>${r.instantDeath ? "ON" : "OFF"}</b></div>
                  <div class="rule-item"><span class="rule-label">Reaparici\xF3n</span><b>${r.respawnMode === "manual" ? "Manual" : "Autom\xE1tica"}</b></div>
                </div>
                <button class="arc-btn blue sm" data-act="toggle-rules" data-gp-back data-gp-default>\u2190 Volver a Pausa</button>` : `<button class="arc-btn primary" data-act="resume" data-gp-default data-gp-back data-gp-start>Reanudar</button>
                <button class="arc-btn blue" data-act="restart">Reiniciar Partida</button>
                <button class="arc-btn yellow" data-act="settings">Configuraci\xF3n General</button>
                <button class="arc-btn purple" data-act="toggle-rules">Reglas Activas</button>
                <button class="arc-btn red" data-act="quit">Salir al Men\xFA Principal</button>`}
        </div>
      </div>
    `;
    el.querySelector('[data-act="resume"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.resumeGame();
    });
    el.querySelector('[data-act="restart"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.startMatch();
    });
    el.querySelector('[data-act="settings"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.setScreen("settings");
    });
    el.querySelector('[data-act="toggle-rules"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.showActiveRulesModal = !this.showActiveRulesModal;
      this.renderPauseMenu();
      this.gpNav.onContentRerendered();
    });
    el.querySelector('[data-act="quit"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.setScreen("title");
    });
    this.root.innerHTML = "";
    this.root.appendChild(el);
  }
  renderResults() {
    const { winnerText, stats } = this.engine.getResultsData();
    const el = document.createElement("div");
    el.className = "title-screen";
    el.style.background = "linear-gradient(180deg, rgba(16,12,32,0.4) 0%, rgba(16,12,32,0.88) 70%)";
    el.innerHTML = `
      <div class="logo-wrap" style="margin-top:4px;">
        <div class="logo-badge">\xA1FIN DE PARTIDA!</div>
        <h1 class="logo-title" style="font-size:clamp(1.9rem,4.5vw,3.4rem);">${winnerText}</h1>
      </div>
      <div class="arcade-panel interactive" style="width:min(700px,95vw);max-height:52dvh;">
        <div class="arcade-panel-body" style="padding:10px 14px;">
          <table class="score-table">
            <thead>
              <tr>
                <th>Jugador</th>
                <th>Eliminaciones</th>
                <th>Noqueos causados</th>
                <th>Veces noqueado</th>
                <th>Vidas restantes</th>
              </tr>
            </thead>
            <tbody>
              ${stats.map(
      (s) => `
                  <tr>
                    <td><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${getColorDef(s.colorId).css};margin-right:6px;"></span><b>${s.name}</b></td>
                    <td>${s.eliminations}</td>
                    <td>${s.knockoutsCaused}</td>
                    <td>${s.timesKnockedOut}</td>
                    <td>${s.livesRemaining}</td>
                  </tr>`
    ).join("")}
            </tbody>
          </table>
        </div>
        <div class="arcade-panel-footer" style="justify-content:center;">
          <button class="arc-btn primary" data-act="rematch" data-gp-default data-gp-start>Revancha</button>
          <button class="arc-btn blue" data-act="menu" data-gp-back>Volver al Men\xFA</button>
        </div>
      </div>
    `;
    el.querySelector('[data-act="rematch"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.launchFromLobby();
    });
    el.querySelector('[data-act="menu"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.setScreen("title");
    });
    this.root.appendChild(el);
  }
  /**
   * Builds a persistent HUD DOM skeleton ONCE per match.
   * Listeners stay attached across frames so buttons like "Revivir", "Pausa" and
   * "Bloquear/Desbloquear Ratón" always respond reliably on the very first click.
   */
  renderPlayingHud() {
    const hud = document.createElement("div");
    hud.className = "hud-root";
    hud.innerHTML = `
      <div data-ref="splitOverlay"></div>

      <div class="hud-top-bar">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button class="arc-btn sm interactive" data-act="pause" style="min-height:38px;padding:6px 12px;" title="Pausa (ESC / Start)">\u23F8</button>
          <div class="hud-pill">\u2764\uFE0F Vidas: <span data-ref="livesVal" style="color:var(--c-yellow)">0</span></div>
          <button
            class="lock-toggle-btn unlocked"
            data-act="toggle-lock"
            data-ref="lockBtn"
            title="Alterna el bloqueo del rat\xF3n para controlar la c\xE1mara o liberar el cursor (Tecla L o bot\xF3n Select en mando)"
          >\u{1F513} Rat\xF3n Libre [L / Select]</button>
        </div>
        <div class="hud-pill hud-timer" data-ref="timerPill">00:00</div>
        <div class="hud-killfeed" data-ref="killfeed"></div>
      </div>

      <div class="crosshair" data-ref="crosshair" style="display:none;"></div>
      <div class="charge-ring" data-ref="chargeRing" style="display:none;"></div>
      <div class="dmg-ring" data-ref="dmgRing" style="opacity:0;"></div>
      <div class="pointer-hint" data-act="lock" data-ref="pointerHint" style="display:none;">
        \u{1F5B1}\uFE0F Haz clic o pulsa [L] / [Select] para bloquear el rat\xF3n \u2022 ESC: Pausa
      </div>
      <div class="prompt-banner" data-ref="promptBanner" style="display:none;"></div>

      <div class="tutorial-box" data-ref="tutorialBox" style="display:none;">
        <div data-ref="tutorialText" style="font-size:0.92rem;font-weight:700;color:#fef08a;"></div>
        <button class="arc-btn red sm" data-act="skip-tut" data-ref="tutorialSkipBtn">Omitir</button>
      </div>

      <div class="ko-overlay" data-ref="koOverlay" style="display:none;">
        <div class="ko-title" data-ref="koTitle">\xA1NOQUEADO!</div>
        <div class="ko-bar-track">
          <div class="ko-bar-fill" data-ref="koBarFill" style="width:0%"></div>
        </div>
        <div class="ko-help" data-ref="koHelp" style="display:none;">\xA1Presiona botones r\xE1pidamente para levantarte!</div>
      </div>

      <div class="death-overlay" data-ref="deathOverlay" style="display:none;">
        <h2 class="death-title">Has muerto! \u2620</h2>
        <button class="arc-btn primary" data-act="revive" data-ref="reviveBtn" style="display:none;">Revivir</button>
        <div class="hud-pill" data-ref="deathAutoPill" style="display:none;">Reapareciendo...</div>
        <div class="hud-pill" data-ref="deathNoLivesPill" style="display:none;color:#fb7185;">Sin vidas restantes \u2014 Esperando fin de partida</div>
      </div>

      <div class="arcade-overlay" data-ref="scoreboardOverlay" style="display:none;background:rgba(15,12,28,0.55);pointer-events:none;">
        <div class="arcade-panel" style="width:min(620px,92vw);">
          <div class="arcade-panel-header"><h2 class="arcade-panel-title">Tabla de Puntuaciones</h2></div>
          <div class="arcade-panel-body">
            <table class="score-table">
              <thead><tr><th>Jugador</th><th>Elim.</th><th>Noqueos</th><th>Vidas</th></tr></thead>
              <tbody data-ref="scoreboardBody"></tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="hud-bottom-left">
        <div class="bar-wrap">
          <div class="bar-head"><span>SALUD</span><span data-ref="hpText">100/100</span></div>
          <div class="bar-track"><div class="bar-fill hp" data-ref="hpFill" style="width:100%"></div></div>
        </div>
        <div class="bar-wrap">
          <div class="bar-head"><span data-ref="stunLabel">ATURDIMIENTO</span><span data-ref="stunText">0%</span></div>
          <div class="bar-track"><div class="bar-fill stun" data-ref="stunFill" style="width:0%"></div></div>
        </div>
      </div>

      <div class="hud-bottom-right">
        <div class="weapon-card">
          <div class="weapon-name" data-ref="weaponName">Pu\xF1os El\xE1sticos</div>
          <div class="weapon-meta" data-ref="weaponMeta">Clic Izq: Pu\xF1o \u2022 Clic Der: Agarre / Cargado</div>
        </div>
      </div>
    `;
    const q = (ref) => hud.querySelector(`[data-ref="${ref}"]`);
    this.hudRefs = {
      splitOverlay: q("splitOverlay"),
      livesVal: q("livesVal"),
      lockBtn: q("lockBtn"),
      timerPill: q("timerPill"),
      killfeed: q("killfeed"),
      crosshair: q("crosshair"),
      chargeRing: q("chargeRing"),
      dmgRing: q("dmgRing"),
      pointerHint: q("pointerHint"),
      promptBanner: q("promptBanner"),
      tutorialBox: q("tutorialBox"),
      tutorialText: q("tutorialText"),
      tutorialSkipBtn: q("tutorialSkipBtn"),
      koOverlay: q("koOverlay"),
      koTitle: q("koTitle"),
      koBarFill: q("koBarFill"),
      koHelp: q("koHelp"),
      deathOverlay: q("deathOverlay"),
      reviveBtn: q("reviveBtn"),
      deathAutoPill: q("deathAutoPill"),
      deathNoLivesPill: q("deathNoLivesPill"),
      scoreboardOverlay: q("scoreboardOverlay"),
      scoreboardBody: q("scoreboardBody"),
      hpText: q("hpText"),
      hpFill: q("hpFill"),
      stunLabel: q("stunLabel"),
      stunText: q("stunText"),
      stunFill: q("stunFill"),
      weaponName: q("weaponName"),
      weaponMeta: q("weaponMeta")
    };
    hud.querySelector('[data-act="pause"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.pauseGame();
    });
    hud.querySelector('[data-act="toggle-lock"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.togglePointerLock();
    });
    hud.querySelector('[data-act="revive"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.manualRevivePlayer(0);
    });
    hud.querySelector('[data-act="skip-tut"]')?.addEventListener("click", () => {
      this.clickSfx();
      this.engine.skipTutorial();
    });
    hud.querySelector('[data-act="lock"]')?.addEventListener("click", () => {
      this.engine.audio.unlock();
      this.engine.requestPointerLock();
    });
    this.hudContainer = hud;
    this.root.appendChild(hud);
  }
  updateHud(snap) {
    if (!this.hudContainer || !this.hudRefs || this.engine.screen !== "playing") return;
    const r = this.hudRefs;
    const unlimited = this.engine.lobby.rules.matchTimeSeconds === 0 || this.engine.lobby.mode === "tutorial";
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    if (snap.localSplitCount !== this.lastSplitCount) {
      this.lastSplitCount = snap.localSplitCount;
      r.splitOverlay.innerHTML = snap.localSplitCount === 2 ? `<div class="split-grid-2"><div class="split-line-v"></div></div>` : snap.localSplitCount > 2 ? `<div class="split-grid-2"><div class="split-line-v"></div><div class="split-line-h"></div></div>` : "";
    }
    r.livesVal.textContent = String(snap.lives);
    const showLockControl = this.engine.lobby.mode !== "local" && !isTouch;
    r.lockBtn.style.display = showLockControl ? "inline-flex" : "none";
    if (showLockControl) {
      r.lockBtn.className = `lock-toggle-btn ${snap.pointerLocked ? "locked" : "unlocked"}`;
      r.lockBtn.textContent = snap.pointerLocked ? "\u{1F512} Rat\xF3n Bloqueado [L / Select]" : "\u{1F513} Rat\xF3n Libre [L / Select]";
    }
    r.timerPill.textContent = snap.suddenDeath ? "\u26A1 MUERTE S\xDABITA" : formatTimer(snap.timerSeconds, unlimited);
    r.timerPill.style.color = snap.suddenDeath ? "#ff4d5e" : "";
    r.timerPill.style.borderColor = snap.suddenDeath ? "#ff4d5e" : "";
    const kfSig = snap.killfeed.map((k) => k.id).join(",");
    if (kfSig !== this.lastKillfeedSig) {
      this.lastKillfeedSig = kfSig;
      r.killfeed.innerHTML = snap.killfeed.map((k) => `<div class="kf-item" style="border-left-color:${k.color}">${k.text}</div>`).join("");
    }
    const showAliveCenter = !snap.isDead && !snap.isKnockedOut && snap.localSplitCount === 1;
    r.crosshair.style.display = showAliveCenter ? "block" : "none";
    if (showAliveCenter) {
      r.crosshair.className = `crosshair ${snap.targetingEnemy ? "target" : ""} ${snap.hitMarkerAlpha > 0.15 ? "hit" : ""}`;
    }
    if (showAliveCenter && snap.chargeRatio > 0.05) {
      const ringScale = (0.72 + snap.chargeRatio * 0.62).toFixed(2);
      r.chargeRing.style.display = "block";
      r.chargeRing.style.opacity = (0.35 + snap.chargeRatio * 0.65).toFixed(2);
      r.chargeRing.style.transform = `translate(-50%,-50%) scale(${ringScale})`;
    } else {
      r.chargeRing.style.display = "none";
    }
    if (showAliveCenter && snap.damageIndicatorAlpha > 0.05) {
      const dmgRot = snap.damageIndicatorAngle !== null ? snap.damageIndicatorAngle * 180 / Math.PI : 0;
      r.dmgRing.style.opacity = snap.damageIndicatorAlpha.toFixed(2);
      r.dmgRing.style.transform = `rotate(${dmgRot.toFixed(0)}deg)`;
    } else {
      r.dmgRing.style.opacity = "0";
    }
    const showPointerHint = showAliveCenter && !snap.pointerLocked && showLockControl;
    r.pointerHint.style.display = showPointerHint ? "block" : "none";
    if (showAliveCenter && snap.grabbingName) {
      r.promptBanner.style.display = "block";
      r.promptBanner.textContent = `\u{1F4AA} Agarrando a ${snap.grabbingName} \u2014 \xA1Clic Izq. para LANZAR!`;
    } else if (showAliveCenter && snap.pickupPrompt) {
      r.promptBanner.style.display = "block";
      r.promptBanner.textContent = snap.pickupPrompt;
    } else {
      r.promptBanner.style.display = "none";
    }
    if (this.engine.lobby.mode === "tutorial") {
      r.tutorialBox.style.display = "flex";
      r.tutorialText.textContent = snap.tutorialDone ? "\u{1F389} \xA1Tutorial Completado! Ya dominas Epic Crazy Arms Battles." : snap.tutorialText;
      r.tutorialSkipBtn.textContent = snap.tutorialDone ? "Finalizar" : "Omitir";
    } else {
      r.tutorialBox.style.display = "none";
    }
    if (snap.isKnockedOut) {
      const birdsStr = "\u{1F424}".repeat(Math.max(1, snap.koBirds));
      r.koOverlay.style.display = "block";
      r.koTitle.textContent = `\xA1NOQUEADO! ${birdsStr} \u2014 ${snap.koTimer.toFixed(1)}s`;
      r.koBarFill.className = `ko-bar-fill ${snap.koFalseHopeShake ? "shake" : ""}`;
      r.koBarFill.style.width = `${Math.min(100, snap.koReviveProgress).toFixed(1)}%`;
      r.koHelp.style.display = snap.koShowHelp ? "block" : "none";
    } else {
      r.koOverlay.style.display = "none";
    }
    if (snap.isDead) {
      r.deathOverlay.style.display = "flex";
      if (snap.canRevive) {
        r.reviveBtn.style.display = "inline-flex";
        r.reviveBtn.textContent = `Revivir (${snap.lives} vidas) \u2022 [Espacio / A]`;
        r.deathAutoPill.style.display = "none";
        r.deathNoLivesPill.style.display = "none";
      } else if (snap.lives > 0) {
        r.reviveBtn.style.display = "none";
        r.deathAutoPill.style.display = "inline-flex";
        r.deathAutoPill.textContent = `Reapareciendo en ${snap.autoRespawnTimer.toFixed(1)}s...`;
        r.deathNoLivesPill.style.display = "none";
      } else {
        r.reviveBtn.style.display = "none";
        r.deathAutoPill.style.display = "none";
        r.deathNoLivesPill.style.display = "inline-flex";
      }
    } else {
      r.deathOverlay.style.display = "none";
    }
    if (this.engine.scoreboardOpen) {
      r.scoreboardOverlay.style.display = "flex";
      r.scoreboardBody.innerHTML = snap.scoreboard.map(
        (s) => `<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${getColorDef(s.colorId).css};margin-right:6px;"></span><b>${s.name}</b></td><td>${s.eliminations}</td><td>${s.knockoutsCaused}</td><td>${s.livesRemaining}</td></tr>`
      ).join("");
    } else {
      r.scoreboardOverlay.style.display = "none";
    }
    r.hpText.textContent = `${snap.health}/${snap.maxHealth}`;
    r.hpFill.className = `bar-fill hp ${snap.health < 30 ? "low" : ""}`;
    r.hpFill.style.width = `${snap.health / snap.maxHealth * 100}%`;
    r.stunLabel.textContent = `ATURDIMIENTO ${snap.koBirds > 0 ? "\u{1F424}".repeat(snap.koBirds) : ""}`;
    r.stunText.textContent = `${snap.stun}%`;
    r.stunFill.style.width = `${snap.stun / snap.maxStun * 100}%`;
    r.weaponName.textContent = snap.weaponName;
    r.weaponMeta.textContent = snap.weaponCategory === "ranged" ? `Munici\xF3n: ${snap.ammo} / ${snap.maxAmmo} \u2022 [G] Lanzar` : snap.weaponCategory === "melee" ? `Arma Blanca (Noqueo) \u2022 [G] Lanzar` : `Clic Izq: Pu\xF1o \u2022 Clic Der: Agarre / Cargado`;
  }
};

// src/main.ts
async function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  const uiRoot = document.getElementById("ui-root");
  if (!canvas || !uiRoot) return;
  const settings = { ...DEFAULT_SETTINGS };
  const lobby = {
    ...DEFAULT_LOBBY,
    teamColors: { ...DEFAULT_LOBBY.teamColors },
    rules: { ...DEFAULT_LOBBY.rules }
  };
  const audio = new AudioManager(settings);
  const engine = new GameEngine(canvas, settings, lobby, audio);
  const ui = new GameUI(uiRoot, engine);
  void loadPreferences().then((prefs) => {
    Object.assign(engine.settings, prefs.settings);
    Object.assign(engine.lobby, prefs.lobby);
    Object.assign(engine.lobby.teamColors, prefs.lobby.teamColors);
    Object.assign(engine.lobby.rules, prefs.lobby.rules);
    audio.updateSettings(engine.settings);
    engine.applyGraphicsQuality();
    engine.refreshLobbyPreview();
    if (engine.screen === "title" || engine.screen === "lobby" || engine.screen === "settings") {
      ui.renderScreen(engine.screen);
    }
  });
  const unlockOnce = () => {
    audio.unlock();
    window.removeEventListener("pointerdown", unlockOnce);
    window.removeEventListener("keydown", unlockOnce);
  };
  window.addEventListener("pointerdown", unlockOnce);
  window.addEventListener("keydown", unlockOnce);
  window.addEventListener("resize", () => engine.resize());
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
  });
  await engine.init();
  window.game = {
    get state() {
      return engine.getDebugState();
    },
    sim(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < steps; i++) {
        engine.step(1 / 60);
      }
      engine.render();
    },
    pause() {
      engine.pauseGame();
    },
    resume() {
      engine.resumeGame();
    },
    startQuickMatch(mode, arena) {
      engine.startMatch(mode ?? "ffa", arena ?? "space");
    },
    triggerKnockoutTest() {
      engine.triggerKnockoutTest();
    }
  };
  const timer = new THREE5.Timer();
  const loop = (time) => {
    requestAnimationFrame(loop);
    timer.update(time);
    const dt = Math.min(0.05, timer.getDelta());
    engine.step(dt);
    ui.updateGamepadNav(dt);
    engine.render();
  };
  requestAnimationFrame(loop);
}
void bootstrap();
//# sourceMappingURL=bundle.js.map
