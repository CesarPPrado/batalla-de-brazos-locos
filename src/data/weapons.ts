import * as THREE from 'three';
import { WeaponDef } from '../types';

export const WEAPONS: WeaponDef[] = [
  // ===== 15 ARMAS BLANCAS / CONTUNDENTES (Enfocadas en llenar el medidor de Noqueo) =====
  {
    id: 'sarten',
    name: 'Sartén de hierro',
    category: 'melee',
    healthDamage: 12,
    stunDamage: 46,
    knockback: 11,
    range: 2.8,
    cooldown: 0.52,
    ammo: 0,
    color: 0x2d3138,
    accentColor: 0x525864,
    sound: 'pan',
    shape: 'pan',
  },
  {
    id: 'bate_madera',
    name: 'Bate de madera',
    category: 'melee',
    healthDamage: 14,
    stunDamage: 42,
    knockback: 13,
    range: 2.9,
    cooldown: 0.5,
    ammo: 0,
    color: 0xc98a4b,
    accentColor: 0x5e3412,
    sound: 'wood',
    shape: 'bat',
  },
  {
    id: 'bate_espuma',
    name: 'Bate de espuma gigante',
    category: 'melee',
    healthDamage: 6,
    stunDamage: 38,
    knockback: 17,
    range: 3.3,
    cooldown: 0.55,
    ammo: 0,
    color: 0x22d3ee,
    accentColor: 0xfacc15,
    sound: 'squeak',
    shape: 'foam_bat',
  },
  {
    id: 'espada_plastico',
    name: 'Espada de plástico',
    category: 'melee',
    healthDamage: 15,
    stunDamage: 32,
    knockback: 8,
    range: 3.0,
    cooldown: 0.36,
    ammo: 0,
    color: 0x38bdf8,
    accentColor: 0xfacc15,
    sound: 'slap',
    shape: 'sword',
  },
  {
    id: 'katana_bambu',
    name: 'Katana de bambú',
    category: 'melee',
    healthDamage: 18,
    stunDamage: 36,
    knockback: 9,
    range: 3.2,
    cooldown: 0.34,
    ammo: 0,
    color: 0x84cc16,
    accentColor: 0x1e293b,
    sound: 'wood',
    shape: 'katana',
  },
  {
    id: 'martillo_inflable',
    name: 'Martillo inflable chillón',
    category: 'melee',
    healthDamage: 4,
    stunDamage: 52,
    knockback: 16,
    range: 3.1,
    cooldown: 0.48,
    ammo: 0,
    color: 0xff3b6b,
    accentColor: 0xffe135,
    sound: 'squeak',
    shape: 'hammer',
  },
  {
    id: 'mazo_goma',
    name: 'Mazo de goma gigante',
    category: 'melee',
    healthDamage: 14,
    stunDamage: 58,
    knockback: 18,
    range: 3.2,
    cooldown: 0.68,
    ammo: 0,
    color: 0x9333ea,
    accentColor: 0xf97316,
    sound: 'slap',
    shape: 'mallet',
  },
  {
    id: 'pescado_congelado',
    name: 'Pescado congelado',
    category: 'melee',
    healthDamage: 10,
    stunDamage: 44,
    knockback: 12,
    range: 2.7,
    cooldown: 0.42,
    ammo: 0,
    color: 0x67e8f9,
    accentColor: 0x0284c7,
    sound: 'slap',
    shape: 'fish',
  },
  {
    id: 'guitarra_electrica',
    name: 'Guitarra eléctrica',
    category: 'melee',
    healthDamage: 16,
    stunDamage: 48,
    knockback: 14,
    range: 3.1,
    cooldown: 0.54,
    ammo: 0,
    color: 0xef4444,
    accentColor: 0xfef08a,
    sound: 'guitar',
    shape: 'guitar',
  },
  {
    id: 'tuberia_metal',
    name: 'Tubería de metal',
    category: 'melee',
    healthDamage: 18,
    stunDamage: 45,
    knockback: 11,
    range: 2.9,
    cooldown: 0.48,
    ammo: 0,
    color: 0x94a3b8,
    accentColor: 0x475569,
    sound: 'metal',
    shape: 'pipe',
  },
  {
    id: 'llave_inglesa',
    name: 'Llave inglesa gigante',
    category: 'melee',
    healthDamage: 16,
    stunDamage: 50,
    knockback: 13,
    range: 3.0,
    cooldown: 0.56,
    ammo: 0,
    color: 0xcbd5e1,
    accentColor: 0xef4444,
    sound: 'metal',
    shape: 'wrench',
  },
  {
    id: 'palo_golf',
    name: 'Palo de golf',
    category: 'melee',
    healthDamage: 13,
    stunDamage: 38,
    knockback: 19,
    range: 3.2,
    cooldown: 0.46,
    ammo: 0,
    color: 0xe2e8f0,
    accentColor: 0x16a34a,
    sound: 'metal',
    shape: 'golf',
  },
  {
    id: 'cartel_stop',
    name: 'Cartel de STOP',
    category: 'melee',
    healthDamage: 17,
    stunDamage: 55,
    knockback: 16,
    range: 3.3,
    cooldown: 0.62,
    ammo: 0,
    color: 0xdc2626,
    accentColor: 0xffffff,
    sound: 'pan',
    shape: 'stop_sign',
  },
  {
    id: 'baguette_duro',
    name: 'Baguette duro',
    category: 'melee',
    healthDamage: 11,
    stunDamage: 41,
    knockback: 10,
    range: 2.8,
    cooldown: 0.4,
    ammo: 0,
    color: 0xd99b43,
    accentColor: 0x925715,
    sound: 'wood',
    shape: 'baguette',
  },
  {
    id: 'guante_resorte',
    name: 'Guante de boxeo en resorte',
    category: 'melee',
    healthDamage: 10,
    stunDamage: 54,
    knockback: 22,
    range: 3.6,
    cooldown: 0.58,
    ammo: 0,
    color: 0xe11d48,
    accentColor: 0xd1d5db,
    sound: 'spring',
    shape: 'spring_glove',
  },

  // ===== 15 ARMAS DE FUEGO / DISTANCIA (Enfocadas en reducir la salud hacia la Muerte) =====
  {
    id: 'pistola_clasica',
    name: 'Pistola clásica',
    category: 'ranged',
    healthDamage: 22,
    stunDamage: 4,
    knockback: 4,
    range: 48,
    cooldown: 0.3,
    ammo: 14,
    projectileSpeed: 65,
    color: 0x334155,
    accentColor: 0x94a3b8,
    sound: 'pistol',
    shape: 'pistol',
  },
  {
    id: 'revolver_pesado',
    name: 'Revólver pesado',
    category: 'ranged',
    healthDamage: 42,
    stunDamage: 8,
    knockback: 8,
    range: 55,
    cooldown: 0.62,
    ammo: 6,
    projectileSpeed: 72,
    color: 0xcbd5e1,
    accentColor: 0x7c2d12,
    sound: 'revolver',
    shape: 'revolver',
  },
  {
    id: 'pistolas_dobles',
    name: 'Pistolas dobles',
    category: 'ranged',
    healthDamage: 16,
    stunDamage: 3,
    knockback: 3,
    range: 44,
    cooldown: 0.16,
    ammo: 24,
    spread: 0.035,
    projectileSpeed: 64,
    color: 0x1e293b,
    accentColor: 0xfacc15,
    sound: 'pistol',
    shape: 'dual_pistols',
  },
  {
    id: 'escopeta_recortada',
    name: 'Escopeta recortada',
    category: 'ranged',
    healthDamage: 13,
    stunDamage: 4,
    knockback: 11,
    range: 24,
    cooldown: 0.72,
    ammo: 6,
    pellets: 6,
    spread: 0.11,
    projectileSpeed: 58,
    color: 0x475569,
    accentColor: 0x9a3412,
    sound: 'shotgun',
    shape: 'sawed_off',
  },
  {
    id: 'escopeta_corredera',
    name: 'Escopeta de corredera',
    category: 'ranged',
    healthDamage: 12,
    stunDamage: 3,
    knockback: 9,
    range: 30,
    cooldown: 0.65,
    ammo: 8,
    pellets: 6,
    spread: 0.075,
    projectileSpeed: 62,
    color: 0x334155,
    accentColor: 0xf97316,
    sound: 'shotgun',
    shape: 'shotgun',
  },
  {
    id: 'subfusil',
    name: 'Subfusil',
    category: 'ranged',
    healthDamage: 11,
    stunDamage: 2,
    knockback: 2.5,
    range: 40,
    cooldown: 0.11,
    ammo: 30,
    spread: 0.045,
    projectileSpeed: 66,
    color: 0x1e293b,
    accentColor: 0x38bdf8,
    sound: 'smg',
    shape: 'smg',
  },
  {
    id: 'rifle_asalto',
    name: 'Rifle de asalto',
    category: 'ranged',
    healthDamage: 17,
    stunDamage: 3,
    knockback: 3.5,
    range: 56,
    cooldown: 0.14,
    ammo: 28,
    spread: 0.025,
    projectileSpeed: 74,
    color: 0x27272a,
    accentColor: 0x22c55e,
    sound: 'rifle',
    shape: 'rifle',
  },
  {
    id: 'francotirador',
    name: 'Rifle de francotirador',
    category: 'ranged',
    healthDamage: 68,
    stunDamage: 10,
    knockback: 11,
    range: 90,
    cooldown: 1.05,
    ammo: 5,
    spread: 0.004,
    projectileSpeed: 98,
    color: 0x1e293b,
    accentColor: 0xef4444,
    sound: 'sniper',
    shape: 'sniper',
  },
  {
    id: 'ballesta_ventosas',
    name: 'Ballesta de ventosas',
    category: 'ranged',
    healthDamage: 34,
    stunDamage: 18,
    knockback: 9,
    range: 50,
    cooldown: 0.62,
    ammo: 10,
    projectileSpeed: 48,
    color: 0x8b5cf6,
    accentColor: 0xff3b4e,
    sound: 'suction',
    shape: 'crossbow',
  },
  {
    id: 'canon_tenis',
    name: 'Cañón de pelotas de tenis',
    category: 'ranged',
    healthDamage: 24,
    stunDamage: 20,
    knockback: 12,
    range: 46,
    cooldown: 0.36,
    ammo: 15,
    projectileSpeed: 44,
    color: 0x2563eb,
    accentColor: 0xd9f99d,
    sound: 'tennis',
    shape: 'tennis_cannon',
  },
  {
    id: 'pistola_bengalas',
    name: 'Pistola de bengalas',
    category: 'ranged',
    healthDamage: 38,
    stunDamage: 12,
    knockback: 10,
    range: 46,
    cooldown: 0.78,
    ammo: 6,
    projectileSpeed: 40,
    splashRadius: 2.8,
    color: 0xf97316,
    accentColor: 0xfef08a,
    sound: 'flare',
    shape: 'flare_gun',
  },
  {
    id: 'ametralladora_pesada',
    name: 'Ametralladora pesada',
    category: 'ranged',
    healthDamage: 12,
    stunDamage: 2,
    knockback: 3,
    range: 50,
    cooldown: 0.085,
    ammo: 50,
    spread: 0.055,
    projectileSpeed: 70,
    color: 0x3f3f46,
    accentColor: 0xf59e0b,
    sound: 'minigun',
    shape: 'minigun',
  },
  {
    id: 'lanzagranadas_espuma',
    name: 'Lanzagranadas de espuma',
    category: 'ranged',
    healthDamage: 46,
    stunDamage: 24,
    knockback: 16,
    range: 42,
    cooldown: 0.9,
    ammo: 6,
    projectileSpeed: 32,
    splashRadius: 4.0,
    color: 0x06b6d4,
    accentColor: 0xff7b00,
    sound: 'foam_grenade',
    shape: 'grenade_launcher',
  },
  {
    id: 'pistola_laser',
    name: 'Pistola láser arcade',
    category: 'ranged',
    healthDamage: 26,
    stunDamage: 6,
    knockback: 5,
    range: 64,
    cooldown: 0.24,
    ammo: 18,
    projectileSpeed: 88,
    color: 0xa855f7,
    accentColor: 0x22d3ee,
    sound: 'laser',
    shape: 'laser_pistol',
  },
  {
    id: 'canon_confeti',
    name: 'Cañón de confeti',
    category: 'ranged',
    healthDamage: 14,
    stunDamage: 12,
    knockback: 18,
    range: 22,
    cooldown: 0.65,
    ammo: 10,
    pellets: 7,
    spread: 0.14,
    projectileSpeed: 42,
    color: 0xec4899,
    accentColor: 0xfde047,
    sound: 'confetti',
    shape: 'confetti_cannon',
  },
];

export const MELEE_WEAPONS = WEAPONS.filter((w) => w.category === 'melee');
export const RANGED_WEAPONS = WEAPONS.filter((w) => w.category === 'ranged');

export function getWeaponById(id: string): WeaponDef | undefined {
  return WEAPONS.find((w) => w.id === id);
}

export function buildWeaponMesh(def: WeaponDef): THREE.Group {
  const g = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: 0.35,
    metalness: def.category === 'ranged' ? 0.35 : 0.18,
  });
  const accMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    roughness: 0.35,
    metalness: 0.15,
  });

  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat = mainMat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const addCyl = (rt: number, rb: number, h: number, x: number, y: number, z: number, mat = mainMat, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 12), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.castShadow = true;
    g.add(m);
    return m;
  };

  switch (def.shape) {
    case 'pan':
      addCyl(0.035, 0.035, 0.4, 0, 0.15, 0, accMat);
      addCyl(0.26, 0.24, 0.07, 0, 0.56, 0, mainMat, Math.PI / 2);
      break;
    case 'bat':
    case 'foam_bat': {
      const s = def.shape === 'foam_bat' ? 1.45 : 1.0;
      addCyl(0.045 * s, 0.03 * s, 0.32, 0, 0.16, 0, accMat);
      addCyl(0.095 * s, 0.05 * s, 0.65, 0, 0.62, 0, mainMat);
      break;
    }
    case 'sword':
    case 'katana':
      addCyl(0.03, 0.03, 0.28, 0, 0.12, 0, accMat);
      addBox(0.24, 0.04, 0.08, 0, 0.27, 0, accMat);
      addBox(def.shape === 'katana' ? 0.04 : 0.09, 0.85, 0.025, 0, 0.7, 0, mainMat);
      break;
    case 'hammer':
    case 'mallet':
      addCyl(0.038, 0.038, 0.68, 0, 0.32, 0, accMat);
      addCyl(0.19, 0.19, 0.44, 0, 0.68, 0, mainMat, 0, Math.PI / 2);
      addCyl(0.20, 0.20, 0.06, -0.22, 0.68, 0, accMat, 0, Math.PI / 2);
      addCyl(0.20, 0.20, 0.06, 0.22, 0.68, 0, accMat, 0, Math.PI / 2);
      break;
    case 'fish': {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mainMat);
      body.scale.set(0.55, 2.3, 0.9);
      body.position.set(0, 0.48, 0);
      g.add(body);
      addBox(0.04, 0.2, 0.28, 0, 0.08, 0, accMat);
      break;
    }
    case 'guitar':
      addBox(0.09, 0.56, 0.04, 0, 0.25, 0, accMat);
      addBox(0.36, 0.46, 0.08, 0, 0.68, 0, mainMat);
      addBox(0.18, 0.08, 0.1, 0, 0.64, 0, accMat);
      break;
    case 'pipe':
      addCyl(0.048, 0.048, 0.9, 0, 0.44, 0, mainMat);
      addCyl(0.072, 0.072, 0.08, 0, 0.85, 0, accMat);
      break;
    case 'wrench':
      addBox(0.08, 0.75, 0.04, 0, 0.36, 0, mainMat);
      addBox(0.28, 0.14, 0.06, 0, 0.78, 0, accMat);
      addBox(0.08, 0.16, 0.06, -0.1, 0.88, 0, accMat);
      addBox(0.08, 0.16, 0.06, 0.1, 0.88, 0, accMat);
      break;
    case 'golf':
      addCyl(0.022, 0.022, 0.95, 0, 0.46, 0, mainMat);
      addBox(0.2, 0.09, 0.08, 0.08, 0.92, 0, accMat);
      break;
    case 'stop_sign':
      addCyl(0.032, 0.032, 0.95, 0, 0.44, 0, accMat);
      addCyl(0.28, 0.28, 0.035, 0, 0.96, 0, mainMat, Math.PI / 2);
      break;
    case 'baguette':
      addCyl(0.085, 0.075, 0.88, 0, 0.44, 0, mainMat);
      addBox(0.14, 0.03, 0.03, 0, 0.36, 0.07, accMat);
      addBox(0.14, 0.03, 0.03, 0, 0.56, 0.07, accMat);
      break;
    case 'spring_glove': {
      addCyl(0.03, 0.03, 0.55, 0, 0.28, 0, accMat);
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mainMat);
      glove.position.set(0, 0.65, 0);
      g.add(glove);
      break;
    }
    case 'pistol':
    case 'revolver':
    case 'flare_gun':
    case 'laser_pistol':
      addBox(0.08, 0.18, 0.1, 0, -0.04, 0.06, accMat);
      addBox(0.09, 0.1, 0.38, 0, 0.08, -0.06, mainMat);
      if (def.shape === 'laser_pistol') {
        addCyl(0.04, 0.04, 0.22, 0, 0.08, -0.32, accMat, Math.PI / 2);
      }
      break;
    case 'dual_pistols':
      addBox(0.07, 0.16, 0.09, -0.1, -0.04, 0.05, accMat);
      addBox(0.08, 0.09, 0.34, -0.1, 0.07, -0.05, mainMat);
      addBox(0.07, 0.16, 0.09, 0.1, -0.04, 0.05, accMat);
      addBox(0.08, 0.09, 0.34, 0.1, 0.07, -0.05, mainMat);
      break;
    case 'sawed_off':
    case 'shotgun': {
      const len = def.shape === 'shotgun' ? 0.72 : 0.48;
      addBox(0.1, 0.14, 0.24, 0, 0.0, 0.14, accMat);
      addCyl(0.04, 0.04, len, 0, 0.09, -len * 0.4, mainMat, Math.PI / 2);
      addCyl(0.036, 0.036, len * 0.7, 0, 0.02, -len * 0.35, accMat, Math.PI / 2);
      break;
    }
    case 'smg':
    case 'rifle':
    case 'sniper': {
      const len = def.shape === 'sniper' ? 0.98 : def.shape === 'rifle' ? 0.76 : 0.52;
      addBox(0.09, 0.15, 0.22, 0, -0.02, 0.12, accMat);
      addBox(0.1, 0.13, len, 0, 0.08, -len * 0.35, mainMat);
      addBox(0.06, 0.22, 0.09, 0, -0.08, -0.12, accMat);
      if (def.shape === 'sniper') {
        addCyl(0.042, 0.042, 0.32, 0, 0.2, -0.16, accMat, Math.PI / 2);
      }
      break;
    }
    case 'crossbow':
      addBox(0.09, 0.1, 0.58, 0, 0.06, -0.1, mainMat);
      addBox(0.62, 0.05, 0.08, 0, 0.09, -0.34, accMat);
      break;
    case 'tennis_cannon':
    case 'grenade_launcher':
    case 'confetti_cannon':
      addBox(0.11, 0.18, 0.14, 0, -0.05, 0.1, accMat);
      addCyl(0.13, 0.11, 0.58, 0, 0.1, -0.18, mainMat, Math.PI / 2);
      addCyl(0.145, 0.145, 0.08, 0, 0.1, -0.46, accMat, Math.PI / 2);
      break;
    case 'minigun':
      addBox(0.18, 0.2, 0.36, 0, 0.04, 0.04, accMat);
      addCyl(0.032, 0.032, 0.68, -0.05, 0.08, -0.42, mainMat, Math.PI / 2);
      addCyl(0.032, 0.032, 0.68, 0.05, 0.08, -0.42, mainMat, Math.PI / 2);
      addCyl(0.032, 0.032, 0.68, 0, 0.0, -0.42, mainMat, Math.PI / 2);
      break;
  }
  return g;
}
