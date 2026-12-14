import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getColorDef, getSuitDef } from './data/cosmetics';
import { buildWeaponMesh } from './data/weapons';
import { PlayerColorId, SuitId, WeaponDef } from './types';

let cachedGummyTemplate: THREE.Group | null = null;

export async function preloadCharacterModel(): Promise<void> {
  if (cachedGummyTemplate) return;
  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync('assets/models/gummy_fighter.glb');
    cachedGummyTemplate = gltf.scene;
  } catch (err) {
    console.warn('Failed to load gummy_fighter.glb, using fallback procedural mesh', err);
    cachedGummyTemplate = createFallbackGummyModel();
  }
}

function createFallbackGummyModel(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'GummyRoot';
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xff2633, roughness: 0.34, metalness: 0.02 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 });

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), bodyMat);
  torso.scale.set(1.05, 1.32, 0.82);
  torso.position.set(0, 0.86, 0);
  torso.name = 'Torso';
  root.add(torso);

  const headPivot = new THREE.Group();
  headPivot.name = 'HeadPivot';
  headPivot.position.set(0, 1.24, 0);
  root.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 14), bodyMat);
  head.position.set(0, 0.25, 0);
  head.name = 'Head';
  headPivot.add(head);

  for (const [side, nm] of [[-1, 'EyeL'], [1, 'EyeR']] as const) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), eyeMat);
    eye.scale.set(1.05, 1.15, 0.42);
    eye.position.set(side * 0.125, 0.27, 0.265);
    eye.name = nm;
    headPivot.add(eye);
  }

  for (const [side, nm] of [[-1, 'LegL'], [1, 'LegR']] as const) {
    const p = new THREE.Group();
    p.name = `${nm}Pivot`;
    p.position.set(side * 0.17, 0.54, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.065, 0.5, 14), bodyMat);
    leg.position.set(side * 0.04, -0.25, 0);
    p.add(leg);
    root.add(p);
  }

  for (const [side, nm] of [[-1, 'ArmL'], [1, 'ArmR']] as const) {
    const p = new THREE.Group();
    p.name = `${nm}Pivot`;
    p.position.set(side * 0.34, 1.14, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.062, 0.66, 14), bodyMat);
    arm.position.set(side * 0.06, -0.33, 0);
    p.add(arm);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), bodyMat);
    fist.position.set(side * 0.12, -0.68, 0.02);
    p.add(fist);
    root.add(p);
  }

  return root;
}

export class GummyCharacterRig {
  public readonly root = new THREE.Group();
  public readonly modelPivot = new THREE.Group();
  public headPivot: THREE.Object3D | null = null;
  public armLPivot: THREE.Object3D | null = null;
  public armRPivot: THREE.Object3D | null = null;
  public legLPivot: THREE.Object3D | null = null;
  public legRPivot: THREE.Object3D | null = null;

  private bodyMat: THREE.MeshStandardMaterial;
  private suitGroup = new THREE.Group();
  private headSuitGroup = new THREE.Group();
  private weaponMount = new THREE.Group();
  private birdsPivot = new THREE.Group();
  private birdMeshes: THREE.Group[] = [];
  private birdAngle = 0;

  private colorId: PlayerColorId;
  private suitId: SuitId;
  private animPhase = 0;
  private punchTimer = 0;
  private punchDuration = 0.26;
  private punchSide = 1;
  private punchHeavy = false;
  private throwTimer = 0;
  private ragdollBlend = 0;

  // Per-arm spring-damper ragdoll inertia state
  private armLRx = 0;
  private armLRz = -0.14;
  private armLVx = 0;
  private armLVz = 0;
  private armLStretch = 1;
  private armLStretchVel = 0;

  private armRRx = 0;
  private armRRz = 0.14;
  private armRVx = 0;
  private armRVz = 0;
  private armRStretch = 1;
  private armRStretchVel = 0;

  constructor(colorId: PlayerColorId, suitId: SuitId) {
    this.colorId = colorId;
    this.suitId = suitId;
    const cDef = getColorDef(colorId);
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: cDef.hex,
      roughness: 0.32,
      metalness: 0.04,
    });

    this.root.add(this.modelPivot);

    const template = cachedGummyTemplate ?? createFallbackGummyModel();
    const clone = template.clone(true);
    clone.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const name = mesh.name.toLowerCase();
        if (name.includes('eye')) {
          mesh.material = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0x222222,
            roughness: 0.18,
          });
        } else {
          mesh.material = this.bodyMat;
        }
      }
    });

    this.modelPivot.add(clone);
    this.headPivot = clone.getObjectByName('HeadPivot') ?? null;
    this.armLPivot = clone.getObjectByName('ArmLPivot') ?? null;
    this.armRPivot = clone.getObjectByName('ArmRPivot') ?? null;
    this.legLPivot = clone.getObjectByName('LegLPivot') ?? null;
    this.legRPivot = clone.getObjectByName('LegRPivot') ?? null;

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

  public applyAppearance(colorId: PlayerColorId, suitId: SuitId): void {
    this.colorId = colorId;
    this.suitId = suitId;
    const cDef = getColorDef(colorId);
    this.bodyMat.color.setHex(cDef.hex);

    this.suitGroup.clear();
    this.headSuitGroup.clear();

    const makeMat = (hex: number, rough = 0.45) =>
      new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.05 });

    if (suitId === 'frog') {
      const green = makeMat(0x39c94a, 0.38);
      const cream = makeMat(0xd9f99d, 0.45);
      const white = makeMat(0xffffff, 0.2);
      const dark = makeMat(0x111827, 0.2);
      // Belly patch
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), cream);
      belly.scale.set(1.0, 1.25, 0.5);
      belly.position.set(0, 0.84, 0.21);
      this.suitGroup.add(belly);
      // Frog eyes on top of head
      for (const s of [-1, 1]) {
        const bump = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), green);
        bump.position.set(s * 0.16, 0.52, 0.04);
        this.headSuitGroup.add(bump);
        const w = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), white);
        w.position.set(s * 0.16, 0.54, 0.11);
        this.headSuitGroup.add(w);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), dark);
        p.position.set(s * 0.16, 0.54, 0.17);
        this.headSuitGroup.add(p);
      }
    } else if (suitId === 'shark') {
      const sharkBlue = makeMat(0x4b7ea8, 0.38);
      const bellyWhite = makeMat(0xeef6fc, 0.45);
      // Dorsal fin on back
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.44, 4), sharkBlue);
      fin.rotation.set(-0.55, 0, 0);
      fin.scale.set(0.35, 1.0, 1.1);
      fin.position.set(0, 1.0, -0.34);
      this.suitGroup.add(fin);
      // Shark hood rim + white teeth around head
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 10, 20), sharkBlue);
      hood.position.set(0, 0.26, 0.18);
      this.headSuitGroup.add(hood);
      for (let i = -2; i <= 2; i++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.07, 4), bellyWhite);
        tooth.rotation.x = Math.PI;
        tooth.position.set(i * 0.07, 0.48, 0.22);
        this.headSuitGroup.add(tooth);
      }
    } else if (suitId === 'panda') {
      const black = makeMat(0x1f2029, 0.45);
      const white = makeMat(0xf8fafc, 0.42);
      // White belly & shoulder sash
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), white);
      belly.scale.set(1.02, 1.2, 0.55);
      belly.position.set(0, 0.84, 0.2);
      this.suitGroup.add(belly);
      // Round panda ears
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), black);
        ear.position.set(s * 0.24, 0.5, 0.0);
        this.headSuitGroup.add(ear);
        const patch = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), black);
        patch.scale.set(1.1, 1.2, 0.35);
        patch.position.set(s * 0.125, 0.27, 0.245);
        this.headSuitGroup.add(patch);
      }
    } else if (suitId === 'astronaut') {
      const white = makeMat(0xf1f5f9, 0.32);
      const orange = makeMat(0xff6b2b, 0.35);
      const visor = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.12,
        metalness: 0.5,
        transparent: true,
        opacity: 0.48,
      });
      // Jetpack
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.22), white);
      pack.position.set(0, 0.94, -0.32);
      this.suitGroup.add(pack);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.24), orange);
      stripe.position.set(0, 0.94, -0.32);
      this.suitGroup.add(stripe);
      // Bubble helmet
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.365, 18, 14), visor);
      helmet.position.set(0, 0.26, 0);
      this.headSuitGroup.add(helmet);
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.055, 10, 18), orange);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.02, 0);
      this.headSuitGroup.add(collar);
    } else if (suitId === 'robot') {
      const cardboard = makeMat(0xc5935d, 0.72);
      const tape = makeMat(0x8a5d32, 0.65);
      const led = new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.8,
      });
      // Cardboard torso box
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.74, 0.58), cardboard);
      box.position.set(0, 0.88, 0);
      this.suitGroup.add(box);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.04), tape);
      panel.position.set(0, 0.96, 0.3);
      this.suitGroup.add(panel);
      // Cardboard head box (open front so eyes peek out!)
      const hTop = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.64), cardboard);
      hTop.position.set(0, 0.56, 0);
      this.headSuitGroup.add(hTop);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.26, 8), tape);
      ant.position.set(0, 0.72, 0);
      this.headSuitGroup.add(ant);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), led);
      bulb.position.set(0, 0.86, 0);
      this.headSuitGroup.add(bulb);
    }
  }

  public setEquippedWeapon(def: WeaponDef | null): void {
    this.weaponMount.clear();
    if (!def) return;
    const mesh = buildWeaponMesh(def);
    mesh.scale.setScalar(0.85);
    if (def.category === 'melee') {
      mesh.rotation.set(Math.PI * 0.38, 0, 0);
    }
    this.weaponMount.add(mesh);
  }

  private buildBirdsPool(): void {
    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xffe033,
      emissive: 0x664400,
      roughness: 0.3,
    });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xff6b00, roughness: 0.4 });
    for (let i = 0; i < 3; i++) {
      const bird = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), yellowMat);
      body.scale.set(1.0, 0.85, 1.25);
      bird.add(body);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.08), yellowMat);
      wingL.position.set(-0.1, 0.02, 0);
      wingL.rotation.z = 0.3;
      bird.add(wingL);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.08), yellowMat);
      wingR.position.set(0.1, 0.02, 0);
      wingR.rotation.z = -0.3;
      bird.add(wingR);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 6), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0, 0.12);
      bird.add(beak);
      bird.visible = false;
      this.birdsPivot.add(bird);
      this.birdMeshes.push(bird);
    }
  }

  public triggerPunch(side: number, heavy = false): void {
    this.punchDuration = heavy ? 0.34 : 0.25;
    this.punchTimer = this.punchDuration;
    this.punchSide = side;
    this.punchHeavy = heavy;
    const imp = heavy ? 11.5 : 8.5;
    if (side <= 0 || heavy) {
      this.armLVx -= imp;
      this.armLStretchVel += heavy ? 10.5 : 8.0;
    }
    if (side >= 0 || heavy) {
      this.armRVx -= imp;
      this.armRStretchVel += heavy ? 10.5 : 8.0;
    }
  }

  public triggerThrow(): void {
    this.throwTimer = 0.28;
    this.armRVx -= 14.0;
    this.armRVz -= 4.5;
    this.armRStretchVel += 9.5;
  }

  public triggerImpactRecoil(side: number, strength = 1): void {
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

  public updateAnimation(
    dt: number,
    speed: number,
    opts: {
      isRagdoll: boolean;
      isGrabbing: boolean;
      isCelebrating?: boolean;
      birdCount: number;
      birdSpinBoost: number;
      crouching?: boolean;
      velY?: number;
      yawRate?: number;
      chargeRatio?: number;
      grabTension?: number;
    }
  ): void {
    this.animPhase += dt * (2.5 + speed * 1.45);
    if (this.punchTimer > 0) this.punchTimer = Math.max(0, this.punchTimer - dt);
    if (this.throwTimer > 0) this.throwTimer = Math.max(0, this.throwTimer - dt);

    const velY = opts.velY ?? 0;
    const yawRate = Math.max(-10, Math.min(10, opts.yawRate ?? 0));
    const charge = opts.chargeRatio ?? 0;
    const grabTension = opts.grabTension ?? 0;

    // Update orbiting cartoon birds
    const spinSpeed = 3.6 + opts.birdCount * 1.4 + opts.birdSpinBoost * 8.0;
    this.birdAngle += dt * spinSpeed;
    for (let i = 0; i < this.birdMeshes.length; i++) {
      const bird = this.birdMeshes[i];
      bird.visible = i < opts.birdCount;
      if (bird.visible) {
        const a = this.birdAngle + (i * Math.PI * 2) / Math.max(1, opts.birdCount);
        const r = 0.42;
        bird.position.set(Math.cos(a) * r, Math.sin(this.birdAngle * 2.5 + i) * 0.07, Math.sin(a) * r);
        bird.rotation.y = -a;
      }
    }

    // Ragdoll limp collapse interpolation
    const targetRag = opts.isRagdoll ? 1 : 0;
    this.ragdollBlend += (targetRag - this.ragdollBlend) * Math.min(1, dt * 10);
    this.birdsPivot.position.set(0, 2.02 - 0.95 * this.ragdollBlend, -0.75 * this.ragdollBlend);

    // Helper to step spring-damper for elastic gummy arms
    const stepArmSpring = (
      val: number,
      vel: number,
      target: number,
      stiffness: number,
      damping: number
    ): [number, number] => {
      const acc = (target - val) * stiffness - vel * damping;
      const nextVel = vel + acc * dt;
      return [val + nextVel * dt, nextVel];
    };

    const applyArmScale = (pivot: THREE.Object3D | null, stretch: number) => {
      if (!pivot) return;
      const s = Math.max(0.75, Math.min(2.05, stretch));
      const inv = 1 / Math.sqrt(s);
      pivot.scale.set(inv, s, inv);
    };

    if (this.ragdollBlend > 0.02) {
      const r = this.ragdollBlend;
      this.modelPivot.rotation.x = -Math.PI * 0.48 * r;
      this.modelPivot.position.y = 0.24 * r;
      const tLRx = (-1.15 + Math.sin(this.animPhase * 1.8) * 0.28) * r;
      const tLRz = (-0.85 + Math.cos(this.animPhase * 1.4) * 0.18) * r;
      const tRRx = (-0.95 + Math.cos(this.animPhase * 1.8) * 0.28) * r;
      const tRRz = (0.9 + Math.sin(this.animPhase * 1.4) * 0.18) * r;
      [this.armLRx, this.armLVx] = stepArmSpring(this.armLRx, this.armLVx, tLRx, 42, 4.5);
      [this.armLRz, this.armLVz] = stepArmSpring(this.armLRz, this.armLVz, tLRz, 42, 4.5);
      [this.armRRx, this.armRVx] = stepArmSpring(this.armRRx, this.armRVx, tRRx, 42, 4.5);
      [this.armRRz, this.armRVz] = stepArmSpring(this.armRRz, this.armRVz, tRRz, 42, 4.5);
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
    const bounce = opts.isCelebrating
      ? Math.abs(Math.sin(this.animPhase * 1.8)) * 0.42
      : Math.min(1, speed / 6) * Math.abs(Math.sin(this.animPhase)) * 0.09;
    this.modelPivot.position.y = crouchOffset + bounce;
    this.modelPivot.scale.y = opts.crouching ? 0.78 : 1.0;

    const swing = Math.min(1, speed / 5.5) * Math.sin(this.animPhase) * 0.75;
    if (this.legLPivot) this.legLPivot.rotation.x = swing;
    if (this.legRPivot) this.legRPivot.rotation.x = -swing;

    // Air/turn floppy inertia offsets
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
      // Charge coil-back
      if (charge > 0.01) {
        const trem = Math.sin(this.animPhase * 12) * 0.06 * charge;
        tLRx = 0.55 * charge + trem;
        tRRx = 0.72 * charge - trem;
        tLRz = -0.35 * charge;
        tRRz = 0.35 * charge;
        tLStretch = 1 - 0.12 * charge;
        tRStretch = 1 - 0.14 * charge;
      }

      // Asymmetric punch snap (brief anticipation -> explosive forward stretch -> elastic return)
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

      // Overhand weapon-throw whip
      if (this.throwTimer > 0) {
        const u = 1 - this.throwTimer / 0.28;
        const whip = u < 0.25 ? -1.4 * (u / 0.25) : -1.4 + Math.sin(((u - 0.25) / 0.75) * Math.PI) * 3.1;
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
}

export interface FPSArmsUpdateInput {
  moveSpeed: number;
  strafeSpeed: number;
  fwdSpeed: number;
  velY: number;
  sprinting: boolean;
  grabbing: boolean;
  grabTension: number;
  grabPullX: number;
  grabPullY: number;
  chargeRatio: number;
  hasWeapon: boolean;
  isMeleeWeapon: boolean;
}

/**
 * First-Person Elastic Arms Rig attached directly to the player's camera.
 * Two-segment articulated rubbery arms (shoulder -> elastic forearm/elbow -> fist)
 * with spring-damper inertia, volume-preserving squash-and-stretch, crisp punch/melee/throw whips,
 * and crosshair-safe framing.
 */
export class FPSArmsRig {
  public readonly root = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private elbowL = new THREE.Group();
  private elbowR = new THREE.Group();
  private sleeveL!: THREE.Mesh;
  private sleeveR!: THREE.Mesh;
  private forearmL!: THREE.Mesh;
  private forearmR!: THREE.Mesh;
  private fistL = new THREE.Group();
  private fistR = new THREE.Group();
  private weaponAnchor = new THREE.Group();

  private skinMat: THREE.MeshStandardMaterial;
  private sleeveMat: THREE.MeshStandardMaterial;
  private cuffMat: THREE.MeshStandardMaterial;

  // Primary shoulder look & movement spring
  private swayX = 0;
  private swayY = 0;
  private swayZ = 0;
  private swayVelX = 0;
  private swayVelY = 0;
  private swayVelZ = 0;

  // Secondary forearm/elbow whip spring (gives gummy follow-through lag!)
  private elbowLagLX = 0;
  private elbowLagLY = 0;
  private elbowVelLX = 0;
  private elbowVelLY = 0;
  private elbowLagRX = 0;
  private elbowLagRY = 0;
  private elbowVelRX = 0;
  private elbowVelRY = 0;

  // Per-arm elastic stretch spring
  private stretchL = 1;
  private stretchVelL = 0;
  private stretchR = 1;
  private stretchVelR = 0;

  private bobPhase = 0;
  private time = 0;

  // Action timers & states
  private punchL = 0;
  private punchLDur = 0.28;
  private punchR = 0;
  private punchRDur = 0.28;
  private punchHeavy = false;
  private meleeSwingTimer = 0;
  private meleeSwingDur = 0.32;
  private meleeSwingSign = 1;
  private throwWhipTimer = 0;
  private throwWhipDur = 0.3;
  private grabThrowTimer = 0;
  private grabThrowDur = 0.28;
  private impactBounceL = 0;
  private impactBounceR = 0;

  private chargeAmt = 0;
  private recoil = 0;
  private grabStretch = 0;

  constructor(colorId: PlayerColorId, suitId: SuitId) {
    this.skinMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.04 });
    this.sleeveMat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05 });
    this.cuffMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.06 });

    this.buildArticulatedArm(this.armL, this.elbowL, this.fistL, -1);
    this.buildArticulatedArm(this.armR, this.elbowR, this.fistR, 1);

    this.armL.position.set(-0.46, -0.35, -0.44);
    this.armR.position.set(0.46, -0.35, -0.44);
    this.root.add(this.armL, this.armR);

    this.weaponAnchor.position.set(0, 0.02, -0.14);
    this.fistR.add(this.weaponAnchor);

    this.applyAppearance(colorId, suitId);
  }

  private buildArticulatedArm(
    shoulder: THREE.Group,
    elbow: THREE.Group,
    fistGroup: THREE.Group,
    side: number
  ): void {
    // Upper sleeve (tapered rubbery arm from shoulder to elbow)
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.066, 0.44, 14), this.sleeveMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.set(0, 0, -0.2);
    shoulder.add(sleeve);

    // Cuff accent ring at elbow joint
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.055, 14), this.cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, -0.42);
    shoulder.add(cuff);

    // Articulated elbow pivot
    elbow.position.set(0, 0, -0.43);
    shoulder.add(elbow);

    // Elastic forearm extending forward from elbow
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.056, 0.24, 14), this.skinMat);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, 0, -0.11);
    elbow.add(forearm);

    // Fist group anchored at end of forearm (repositioned dynamically with forearm stretch so fist doesn't distort!)
    fistGroup.position.set(0, 0, -0.24);
    elbow.add(fistGroup);

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.102, 16, 12), this.skinMat);
    fist.scale.set(0.95, 0.92, 1.1);
    fistGroup.add(fist);

    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), this.skinMat);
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

  public applyAppearance(colorId: PlayerColorId, suitId: SuitId): void {
    const cDef = getColorDef(colorId);
    const sDef = getSuitDef(suitId);
    this.skinMat.color.setHex(cDef.hex);
    this.sleeveMat.color.setHex(sDef.sleeveColor ?? cDef.hex);
    this.cuffMat.color.setHex(sDef.cuffColor);
  }

  public setWeapon(def: WeaponDef | null): void {
    this.weaponAnchor.clear();
    if (!def) return;
    const mesh = buildWeaponMesh(def);
    mesh.scale.setScalar(0.84);
    if (def.category === 'melee') {
      mesh.rotation.set(-0.32, 0, 0.18);
      mesh.position.set(-0.02, -0.02, -0.04);
    } else {
      mesh.position.set(-0.05, 0.05, -0.08);
    }
    this.weaponAnchor.add(mesh);
  }

  public addLookInertia(dx: number, dy: number): void {
    // Clamp per-event impulse so sharp mouse flicks feel lively without blocking the center crosshair
    const ix = Math.max(-0.26, Math.min(0.26, -dx * 0.0024));
    const iy = Math.max(-0.22, Math.min(0.22, dy * 0.0022));
    this.swayVelX += ix;
    this.swayVelY += iy;
    // Secondary forearm whips slightly behind shoulder
    this.elbowVelLX += ix * 1.45;
    this.elbowVelLY += iy * 1.35;
    this.elbowVelRX += ix * 1.45;
    this.elbowVelRY += iy * 1.35;
  }

  public triggerLandingBounce(impactSpeed: number): void {
    const k = Math.min(1.0, Math.abs(impactSpeed) / 14);
    this.swayVelY -= 1.45 * k;
    this.elbowVelLY -= 2.2 * k;
    this.elbowVelRY -= 2.2 * k;
  }

  public triggerPunch(side: 'left' | 'right' | 'both', opts?: { heavy?: boolean; meleeSwing?: boolean }): void {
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
    if (side === 'left' || side === 'both') {
      this.punchLDur = dur;
      this.punchL = dur;
      this.stretchVelL += heavy ? 15.0 : 11.0;
      this.elbowVelLX += 2.2;
    }
    if (side === 'right' || side === 'both') {
      this.punchRDur = dur;
      this.punchR = dur;
      this.stretchVelR += heavy ? 15.0 : 11.0;
      this.elbowVelRX -= 2.2;
    }
  }

  public triggerImpactBounce(side: 'left' | 'right' | 'both', strength = 1): void {
    const s = Math.max(0.4, Math.min(1.6, strength));
    if (side === 'left' || side === 'both') {
      this.impactBounceL = Math.min(1.2, this.impactBounceL + 0.85 * s);
      this.stretchVelL -= 9.5 * s;
      this.elbowVelLY += 2.6 * s;
    }
    if (side === 'right' || side === 'both') {
      this.impactBounceR = Math.min(1.2, this.impactBounceR + 0.85 * s);
      this.stretchVelR -= 9.5 * s;
      this.elbowVelRY += 2.6 * s;
    }
    this.swayVelZ += 1.2 * s;
  }

  public triggerThrowWhip(): void {
    this.throwWhipDur = 0.28;
    this.throwWhipTimer = this.throwWhipDur;
    this.stretchVelR += 13.5;
    this.elbowVelRY -= 4.2;
    this.elbowVelRX -= 2.6;
  }

  public triggerGrabThrow(): void {
    this.grabThrowDur = 0.28;
    this.grabThrowTimer = this.grabThrowDur;
    this.stretchVelL += 13.0;
    this.stretchVelR += 13.0;
    this.swayVelZ -= 1.6;
  }

  public triggerRecoil(): void {
    this.recoil = 1.0;
    this.swayVelZ += 1.35;
    this.elbowVelRY += 2.1;
  }

  private evalPunchCurve(timer: number, dur: number): number {
    if (timer <= 0 || dur <= 0) return 0;
    const u = 1 - timer / dur;
    if (u < 0.12) {
      // Crisp anticipation pullback
      return -(u / 0.12) * 0.22;
    }
    if (u < 0.4) {
      // Explosive elastic snap forward
      const k = (u - 0.12) / 0.28;
      return -0.22 + Math.sin(k * Math.PI * 0.5) * 1.38;
    }
    // Springy damped retraction with subtle overshoot
    const k = (u - 0.4) / 0.6;
    return 1.16 * (1 - k) * Math.cos(k * Math.PI * 0.68);
  }

  public update(dt: number, input: FPSArmsUpdateInput): void {
    this.time += dt;

    // Movement-induced spring targets (strafing, forward momentum, vertical jump/fall lag)
    const targetSwayX = Math.max(-0.065, Math.min(0.065, -input.strafeSpeed * 0.0075));
    const targetSwayY = Math.max(-0.075, Math.min(0.055, -input.velY * 0.0068));
    const targetSwayZ = Math.max(-0.04, Math.min(0.05, input.fwdSpeed * 0.0045));

    // Primary shoulder spring (lively, responsive, settles cleanly for accurate aim)
    const stiffness = input.hasWeapon && !input.isMeleeWeapon ? 140 : 112;
    const damping = input.hasWeapon && !input.isMeleeWeapon ? 15.5 : 12.2;
    this.swayVelX += ((targetSwayX - this.swayX) * stiffness - this.swayVelX * damping) * dt;
    this.swayVelY += ((targetSwayY - this.swayY) * stiffness - this.swayVelY * damping) * dt;
    this.swayVelZ += ((targetSwayZ - this.swayZ) * stiffness - this.swayVelZ * damping) * dt;
    this.swayX = Math.max(-0.13, Math.min(0.13, this.swayX + this.swayVelX * dt));
    this.swayY = Math.max(-0.12, Math.min(0.11, this.swayY + this.swayVelY * dt));
    this.swayZ = Math.max(-0.12, Math.min(0.12, this.swayZ + this.swayVelZ * dt));

    // Secondary elbow/forearm whip springs (looser & springier for rubbery gummy feel!)
    const eStiff = 82;
    const eDamp = 9.0;
    this.elbowVelLX += (-this.elbowLagLX * eStiff - this.elbowVelLX * eDamp) * dt;
    this.elbowVelLY += (-this.elbowLagLY * eStiff - this.elbowVelLY * eDamp) * dt;
    this.elbowLagLX = Math.max(-0.32, Math.min(0.32, this.elbowLagLX + this.elbowVelLX * dt));
    this.elbowLagLY = Math.max(-0.28, Math.min(0.28, this.elbowLagLY + this.elbowVelLY * dt));

    this.elbowVelRX += (-this.elbowLagRX * eStiff - this.elbowVelRX * eDamp) * dt;
    this.elbowVelRY += (-this.elbowLagRY * eStiff - this.elbowVelRY * eDamp) * dt;
    this.elbowLagRX = Math.max(-0.32, Math.min(0.32, this.elbowLagRX + this.elbowVelRX * dt));
    this.elbowLagRY = Math.max(-0.28, Math.min(0.28, this.elbowLagRY + this.elbowVelRY * dt));

    // Step timers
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
    const gt = this.grabThrowTimer > 0 ? Math.sin((this.grabThrowTimer / this.grabThrowDur) * Math.PI) : 0;

    // Melee weapon whip arc (wind-up -> fast diagonal slash -> elastic follow-through)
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

    // Crisp right-arm overhand/sidearm whip when throwing weapon with KeyG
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

    // Charged punch elastic coil tremor (both arms coil back with visible gummy tension!)
    const chargeShakeX = this.chargeAmt > 0.05 ? Math.sin(this.time * 42) * 0.016 * this.chargeAmt : 0;
    const chargeShakeY = this.chargeAmt > 0.05 ? Math.cos(this.time * 37) * 0.014 * this.chargeAmt : 0;

    // Grab tension vibration & elastic pull toward dragged rival
    const grabVibX = this.grabStretch > 0.05 ? Math.sin(this.time * 28) * (0.008 + input.grabTension * 0.016) * this.grabStretch : 0;
    const grabVibY = this.grabStretch > 0.05 ? Math.cos(this.time * 24) * (0.006 + input.grabTension * 0.012) * this.grabStretch : 0;
    const gPullX = Math.max(-0.18, Math.min(0.18, input.grabPullX)) * this.grabStretch;
    const gPullY = Math.max(-0.14, Math.min(0.14, input.grabPullY)) * this.grabStretch;

    // Elastic stretch spring targets (forearm + sleeve stretch on punch/melee/grab/throw!)
    const targetStretchL =
      1 +
      Math.max(0, pL) * (this.punchHeavy ? 0.82 : 0.56) +
      this.grabStretch * (0.48 + input.grabTension * 0.35) +
      gt * 0.52 -
      this.chargeAmt * 0.18;
    const targetStretchR =
      1 +
      Math.max(0, pR) * (this.punchHeavy ? 0.82 : 0.56) +
      Math.max(0, mReach) * 0.95 +
      Math.max(0, tReach) * 0.85 +
      this.grabStretch * (0.48 + input.grabTension * 0.35) +
      gt * 0.52 -
      this.chargeAmt * 0.2;

    const strStiff = 155;
    const strDamp = 12.5;
    this.stretchVelL += ((targetStretchL - this.stretchL) * strStiff - this.stretchVelL * strDamp) * dt;
    this.stretchL = Math.max(0.72, Math.min(2.25, this.stretchL + this.stretchVelL * dt));
    this.stretchVelR += ((targetStretchR - this.stretchR) * strStiff - this.stretchVelR * strDamp) * dt;
    this.stretchR = Math.max(0.72, Math.min(2.25, this.stretchR + this.stretchVelR * dt));

    // Apply volume-preserving squash-and-stretch to sleeve & forearm while keeping fists undistorted
    const applyElasticSegments = (
      sleeve: THREE.Mesh,
      forearm: THREE.Mesh,
      elbow: THREE.Group,
      fist: THREE.Group,
      stretch: number,
      impactSquash: number
    ) => {
      const upperS = 1 + (stretch - 1) * 0.42;
      const upperInv = 1 / Math.sqrt(upperS);
      sleeve.scale.set(upperInv, upperS, upperInv);

      const foreS = 1 + (stretch - 1) * 0.95;
      const foreInv = 1 / Math.sqrt(foreS);
      forearm.scale.set(foreInv, foreS, foreInv);
      forearm.position.z = -0.11 * foreS;

      elbow.position.z = -0.43 - (upperS - 1) * 0.2;
      fist.position.z = -0.24 * foreS;
      // Subtle impact squash on fist when landing a punch
      const fSquash = 1 - impactSquash * 0.18;
      const fBulge = 1 + impactSquash * 0.14;
      fist.scale.set(fBulge, fBulge, fSquash);
    };

    applyElasticSegments(this.sleeveL, this.forearmL, this.elbowL, this.fistL, this.stretchL, this.impactBounceL);
    applyElasticSegments(this.sleeveR, this.forearmR, this.elbowR, this.fistR, this.stretchR, this.impactBounceR);

    // Crosshair-safe resting & dynamic positions (left arm stays <= -0.18 X, right arm stays >= 0.18 X when idle/moving)
    const leftX = Math.min(
      -0.16,
      -0.46 + this.swayX + bobX + this.grabStretch * 0.13 + gPullX * 0.5 + grabVibX + pL * 0.19 - this.chargeAmt * 0.06 + chargeShakeX
    );
    const leftY = Math.min(
      -0.12,
      -0.35 + this.swayY - bobY + pL * 0.09 + gPullY * 0.4 + grabVibY + chargeShakeY - this.chargeAmt * 0.03
    );
    const leftZ =
      -0.43 +
      this.swayZ -
      pL * (this.punchHeavy ? 0.56 : 0.46) -
      this.grabStretch * (0.32 + input.grabTension * 0.14) -
      gt * 0.36 +
      this.chargeAmt * 0.16 +
      this.impactBounceL * 0.12;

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
      rightBaseX +
        this.swayX +
        bobX -
        this.grabStretch * 0.13 +
        gPullX * 0.5 -
        grabVibX -
        pR * 0.19 +
        mArcX * 0.65 +
        tArcX +
        this.chargeAmt * 0.07 -
        chargeShakeX
    );
    const rightY = Math.min(
      -0.1,
      -0.35 +
        this.swayY -
        bobY +
        pR * 0.09 +
        mArcY +
        tArcY +
        gPullY * 0.4 -
        grabVibY +
        this.recoil * 0.055 -
        chargeShakeY -
        this.chargeAmt * 0.03
    );
    const rightZ =
      -0.43 +
      this.swayZ -
      pR * (this.punchHeavy ? 0.56 : 0.46) -
      mReach * 0.52 -
      tReach * 0.54 -
      this.grabStretch * (0.32 + input.grabTension * 0.14) -
      gt * 0.36 +
      this.chargeAmt * 0.2 +
      this.recoil * 0.13 +
      this.impactBounceR * 0.12;

    this.armR.position.set(rightX, rightY, rightZ);
    this.armR.rotation.set(
      (input.hasWeapon && !input.isMeleeWeapon ? 0.05 : 0) +
        pR * 0.18 +
        mPitch +
        tPitch +
        this.recoil * 0.32 +
        this.swayY * 1.15 +
        gPullY * 0.8 +
        gt * 0.18,
      -this.swayX * 1.2 + this.grabStretch * 0.26 - gPullX * 0.9 + pR * 0.22 - mArcX * 1.15,
      0.08 + bobX * 1.4 + mRoll - input.strafeSpeed * 0.015
    );
    this.elbowR.rotation.set(
      this.elbowLagRY * 0.85 + pR * 0.12 + mPitch * 0.28 + tPitch * 0.35,
      this.elbowLagRX * 0.95 + pR * 0.15,
      -this.elbowLagRX * 0.4 + mRoll * 0.35
    );
  }
}
