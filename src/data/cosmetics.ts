import { BotDifficulty, PlayerColorId, SuitId } from '../types';

export interface ColorDef {
  id: PlayerColorId;
  name: string;
  hex: number;
  css: string;
}

export const PLAYER_COLORS: ColorDef[] = [
  { id: 'red', name: 'Rojo', hex: 0xff2633, css: '#ff2633' },
  { id: 'yellow', name: 'Amarillo', hex: 0xffcf1a, css: '#ffcf1a' },
  { id: 'green', name: 'Verde', hex: 0x22d159, css: '#22d159' },
  { id: 'blue', name: 'Azul', hex: 0x2684ff, css: '#2684ff' },
  { id: 'purple', name: 'Morado', hex: 0xa64dff, css: '#a64dff' },
  { id: 'orange', name: 'Naranja', hex: 0xff7b1c, css: '#ff7b1c' },
];

export interface SuitDef {
  id: SuitId;
  name: string;
  sleeveColor: number | null; // null = use player body color
  cuffColor: number;
}

export const PLAYER_SUITS: SuitDef[] = [
  { id: 'base', name: 'Cuerpo base liso', sleeveColor: null, cuffColor: 0xffffff },
  { id: 'frog', name: 'Traje de rana saltarina', sleeveColor: 0x39c94a, cuffColor: 0xc2f970 },
  { id: 'shark', name: 'Traje de tiburón', sleeveColor: 0x4b7ea8, cuffColor: 0xe6f2fa },
  { id: 'panda', name: 'Traje de panda', sleeveColor: 0x23232a, cuffColor: 0xf7f7fa },
  { id: 'astronaut', name: 'Traje de astronauta retro', sleeveColor: 0xf1f5f9, cuffColor: 0xff6b2b },
  { id: 'robot', name: 'Traje de robot de cartón', sleeveColor: 0xc5935d, cuffColor: 0x8a5d32 },
];

export const BOT_DIFFICULTIES: { id: BotDifficulty; name: string; speedMult: number; aimError: number; attackRate: number; mashRate: number }[] = [
  { id: 'recluta', name: 'Recluta', speedMult: 0.72, aimError: 0.28, attackRate: 0.55, mashRate: 3.0 },
  { id: 'soldado', name: 'Soldado', speedMult: 0.85, aimError: 0.19, attackRate: 0.78, mashRate: 4.5 },
  { id: 'sargento', name: 'Sargento', speedMult: 0.96, aimError: 0.13, attackRate: 1.0, mashRate: 6.0 },
  { id: 'teniente', name: 'Teniente', speedMult: 1.06, aimError: 0.08, attackRate: 1.22, mashRate: 7.5 },
  { id: 'capitan', name: 'Capitán', speedMult: 1.16, aimError: 0.04, attackRate: 1.45, mashRate: 9.2 },
];

export function getColorDef(id: PlayerColorId): ColorDef {
  return PLAYER_COLORS.find((c) => c.id === id) ?? PLAYER_COLORS[0];
}

export function getSuitDef(id: SuitId): SuitDef {
  return PLAYER_SUITS.find((s) => s.id === id) ?? PLAYER_SUITS[0];
}

export function getDifficultyDef(id: BotDifficulty) {
  return BOT_DIFFICULTIES.find((d) => d.id === id) ?? BOT_DIFFICULTIES[1];
}
