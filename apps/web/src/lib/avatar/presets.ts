import {
  AVATAR_ACCESSORY_SLOTS,
  AVATAR_ACCESSORIES,
  AVATAR_ENUM_OPTIONS,
  AVATAR_PALETTES,
  AVATAR_SLIDER_RANGES,
  DEFAULT_AVATAR_CONFIG,
  type AvatarAccessory,
  type AvatarConfig,
  type AvatarSliderKey,
} from '@libas/shared';

export type AvatarTemplateId = 'masculine' | 'feminine' | 'androgynous';

/** Starting points only: every trait stays editable afterwards. */
export const AVATAR_TEMPLATES: Record<AvatarTemplateId, AvatarConfig> = {
  masculine: {
    ...DEFAULT_AVATAR_CONFIG,
    bodyType: 'athletic',
    shoulderWidth: 1.05,
    faceShape: 'square',
    jawline: 'defined',
    hairStyle: 'side-part',
    hairColor: '#2B2118',
    eyebrows: 'thick',
    eyelashes: 'none',
    noseShape: 'straight',
    mouthShape: 'smile',
    lipColor: '#B5655E',
    lipSize: 0.9,
    facialHair: 'stubble',
    top: 'tshirt',
    topColor: '#2F3E5C',
    bottom: 'jeans',
    bottomColor: '#3E5C8A',
    shoes: 'sneakers',
    shoesColor: '#F4F1EA',
  },
  feminine: {
    ...DEFAULT_AVATAR_CONFIG,
    bodyType: 'curvy',
    shoulderWidth: 0.95,
    faceShape: 'heart',
    jawline: 'soft',
    chin: 'pointed',
    hairStyle: 'long-wavy',
    hairColor: '#4A3222',
    eyeShape: 'almond',
    eyeSize: 1.08,
    eyebrows: 'arched',
    eyelashes: 'long',
    eyeDetails: 'eyeliner',
    noseShape: 'button',
    noseSize: 0.9,
    mouthShape: 'smile',
    lipSize: 1.12,
    lipColor: '#B8324A',
    cheeks: 'blush',
    facialHair: 'none',
    top: 'sweater',
    topColor: '#E6D3B3',
    bottom: 'skirt',
    bottomColor: '#2F3E5C',
    shoes: 'boots',
    shoesColor: '#4A3222',
    accessories: ['earrings', 'necklace'],
    accessoryColor: '#C8A24A',
    background: '#F5E1E6',
  },
  androgynous: {
    ...DEFAULT_AVATAR_CONFIG,
    bodyType: 'slim',
    faceShape: 'oval',
    jawline: 'soft',
    hairStyle: 'bob',
    hairColor: '#0F0D0C',
    eyeShape: 'monolid',
    eyebrows: 'straight',
    eyelashes: 'natural',
    noseShape: 'straight',
    mouthShape: 'neutral',
    lipColor: '#C87C74',
    facialHair: 'none',
    top: 'hoodie',
    topColor: '#8A8378',
    bottom: 'joggers',
    bottomColor: '#1F1B16',
    shoes: 'sneakers',
    shoesColor: '#F4F1EA',
    accessories: ['glasses'],
    accessoryColor: '#1F1B16',
    background: '#E3ECF5',
  },
};

/** Ready-made looks shown under the templates. */
export const AVATAR_STARTER_LOOKS: { id: string; config: AvatarConfig }[] = [
  {
    id: 'street',
    config: {
      ...AVATAR_TEMPLATES.masculine,
      skinTone: '#8E5A35',
      hairStyle: 'afro',
      hairColor: '#0F0D0C',
      facialHair: 'short-beard',
      facialHairColor: '#0F0D0C',
      top: 'hoodie',
      topColor: '#B8622E',
      bottom: 'joggers',
      bottomColor: '#1F1B16',
      accessories: ['headphones'],
      accessoryColor: '#1F1B16',
      background: '#FFF4D6',
    },
  },
  {
    id: 'office',
    config: {
      ...AVATAR_TEMPLATES.feminine,
      skinTone: '#F6D0B1',
      hairStyle: 'bun',
      hairColor: '#8E5B34',
      top: 'blazer',
      topColor: '#1F1B16',
      bottom: 'trousers',
      bottomColor: '#1F1B16',
      shoes: 'formal',
      shoesColor: '#1F1B16',
      accessories: ['glasses', 'watch'],
      accessoryColor: '#C8A24A',
      background: '#ECE6F6',
    },
  },
  {
    id: 'sport',
    config: {
      ...AVATAR_TEMPLATES.masculine,
      skinTone: '#C98E5E',
      hairStyle: 'buzz',
      faceShape: 'oval',
      facialHair: 'none',
      top: 'sport-top',
      topColor: '#C1121F',
      bottom: 'shorts',
      bottomColor: '#1F1B16',
      accessories: ['cap', 'watch'],
      accessoryColor: '#F4F1EA',
      background: '#E6F0E4',
    },
  },
  {
    id: 'evening',
    config: {
      ...AVATAR_TEMPLATES.feminine,
      skinTone: '#6E4226',
      hairStyle: 'braids',
      hairColor: '#0F0D0C',
      top: 'gown',
      topColor: '#8E2B3A',
      shoes: 'formal',
      shoesColor: '#1F1B16',
      accessories: ['earrings', 'necklace'],
      accessoryColor: '#C8A24A',
      background: '#2A251D',
    },
  },
  {
    id: 'classic',
    config: {
      ...AVATAR_TEMPLATES.masculine,
      skinTone: '#FBE3D0',
      hairStyle: 'quiff',
      hairColor: '#B27A45',
      facialHair: 'full-beard',
      facialHairColor: '#8E5B34',
      eyeColor: '#3E6E9E',
      top: 'shirt',
      topColor: '#7FA7C9',
      bottom: 'chinos',
      bottomColor: '#E6D3B3',
      shoes: 'formal',
      shoesColor: '#4A3222',
      accessories: ['watch'],
      accessoryColor: '#4A3222',
      background: '#DDE5E8',
    },
  },
  {
    id: 'casual',
    config: {
      ...AVATAR_TEMPLATES.androgynous,
      skinTone: '#E0A879',
      hairStyle: 'curly-short',
      hairColor: '#D14D7A',
      cheeks: 'freckles',
      top: 'jacket',
      topColor: '#2F5D46',
      bottom: 'jeans',
      bottomColor: '#3E5C8A',
      accessories: ['nose-ring', 'beanie'],
      accessoryColor: '#C8A24A',
      background: '#E6F0E4',
    },
  },
];

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

function randomInRange(key: AvatarSliderKey, spread = 0.7): number {
  const { min, max } = AVATAR_SLIDER_RANGES[key];
  const mid = (min + max) / 2;
  const value = mid + (Math.random() - 0.5) * (max - min) * spread;
  return Math.round(value * 100) / 100;
}

/** A coherent random avatar (no clashing accessories, dresses without bottoms...). */
export function randomAvatar(): AvatarConfig {
  const feminine = Math.random() < 0.5;
  const top = pick(AVATAR_ENUM_OPTIONS.top.filter((t) => feminine || (t !== 'dress' && t !== 'gown')));
  const hair = pick(AVATAR_ENUM_OPTIONS.hairStyle);
  const hairColor = Math.random() < 0.85 ? pick(AVATAR_PALETTES.hairColor.slice(0, 11)) : pick(AVATAR_PALETTES.hairColor);

  const accessories: AvatarAccessory[] = [];
  const usedSlots = new Set<string>();
  const accessoryCount = Math.floor(Math.random() * 3);
  for (let i = 0; i < accessoryCount; i++) {
    const candidate = pick(AVATAR_ACCESSORIES);
    const slot = AVATAR_ACCESSORY_SLOTS[candidate];
    if (accessories.includes(candidate) || (slot && usedSlots.has(slot))) continue;
    if (slot) usedSlots.add(slot);
    accessories.push(candidate);
  }

  return {
    ...DEFAULT_AVATAR_CONFIG,
    bodyType: pick(AVATAR_ENUM_OPTIONS.bodyType),
    height: randomInRange('height'),
    legLength: randomInRange('legLength', 0.5),
    shoulderWidth: randomInRange('shoulderWidth', 0.5),
    skinTone: pick(AVATAR_PALETTES.skinTone),
    faceShape: pick(AVATAR_ENUM_OPTIONS.faceShape),
    faceWidth: randomInRange('faceWidth', 0.5),
    faceLength: randomInRange('faceLength', 0.5),
    jawline: pick(AVATAR_ENUM_OPTIONS.jawline),
    cheeks: pick(AVATAR_ENUM_OPTIONS.cheeks),
    chin: pick(AVATAR_ENUM_OPTIONS.chin),
    forehead: randomInRange('forehead', 0.5),
    hairStyle: hair,
    hairColor,
    eyeShape: pick(AVATAR_ENUM_OPTIONS.eyeShape),
    eyeSize: randomInRange('eyeSize', 0.6),
    eyeSpacing: randomInRange('eyeSpacing', 0.5),
    eyeColor: pick(AVATAR_PALETTES.eyeColor),
    eyebrows: pick(AVATAR_ENUM_OPTIONS.eyebrows),
    eyelashes: feminine ? pick(['natural', 'long'] as const) : pick(['none', 'natural'] as const),
    eyeDetails: feminine && Math.random() < 0.4 ? 'eyeliner' : 'none',
    noseShape: pick(AVATAR_ENUM_OPTIONS.noseShape),
    noseSize: randomInRange('noseSize', 0.5),
    noseWidth: randomInRange('noseWidth', 0.5),
    mouthShape: pick(AVATAR_ENUM_OPTIONS.mouthShape),
    lipSize: randomInRange('lipSize', 0.6),
    lipColor: pick(AVATAR_PALETTES.lipColor),
    facialHair: feminine ? 'none' : pick(AVATAR_ENUM_OPTIONS.facialHair),
    facialHairColor: hairColor,
    top,
    topColor: pick(AVATAR_PALETTES.clothing),
    bottom: pick(AVATAR_ENUM_OPTIONS.bottom.filter((b) => feminine || b !== 'skirt')),
    bottomColor: pick(AVATAR_PALETTES.clothing),
    shoes: pick(AVATAR_ENUM_OPTIONS.shoes),
    shoesColor: pick(AVATAR_PALETTES.clothing),
    accessories,
    accessoryColor: pick(AVATAR_PALETTES.accessory),
    background: pick(AVATAR_PALETTES.background),
  };
}

/** Adds or removes an accessory, replacing any other one worn on the same slot. */
export function toggleAccessory(current: AvatarAccessory[], accessory: AvatarAccessory): AvatarAccessory[] {
  if (current.includes(accessory)) return current.filter((a) => a !== accessory);
  const slot = AVATAR_ACCESSORY_SLOTS[accessory];
  const kept = slot ? current.filter((a) => AVATAR_ACCESSORY_SLOTS[a] !== slot) : current;
  return [...kept, accessory];
}
