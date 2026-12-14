// Stylised (Bitmoji-like) avatar definition shared by the backend (validation),
// the web editor/renderer and, later, the mobile app. Every option list here is
// the single source of truth: the renderer draws each value, the API rejects
// anything else.

export const AVATAR_CONFIG_VERSION = 1;

export const AVATAR_BODY_TYPES = ['slim', 'average', 'athletic', 'curvy', 'plus'] as const;
export const AVATAR_FACE_SHAPES = ['oval', 'round', 'square', 'heart', 'long', 'diamond'] as const;
export const AVATAR_JAWLINES = ['soft', 'defined', 'wide'] as const;
export const AVATAR_CHINS = ['round', 'pointed', 'square', 'cleft'] as const;
export const AVATAR_CHEEKS = ['natural', 'blush', 'freckles', 'dimples', 'contoured'] as const;
export const AVATAR_HAIR_STYLES = [
  'bald',
  'buzz',
  'short',
  'crew',
  'quiff',
  'side-part',
  'curly-short',
  'wavy',
  'bob',
  'long-straight',
  'long-wavy',
  'curly-long',
  'afro',
  'ponytail',
  'bun',
  'braids',
  'mohawk',
] as const;
export const AVATAR_EYE_SHAPES = ['almond', 'round', 'hooded', 'monolid', 'upturned', 'downturned'] as const;
export const AVATAR_EYEBROWS = ['natural', 'thick', 'thin', 'arched', 'straight', 'bushy'] as const;
export const AVATAR_EYELASHES = ['none', 'natural', 'long'] as const;
export const AVATAR_EYE_DETAILS = ['none', 'eyeliner', 'bags', 'lashline'] as const;
export const AVATAR_NOSE_SHAPES = ['button', 'straight', 'wide', 'pointed', 'round', 'aquiline'] as const;
export const AVATAR_MOUTH_SHAPES = ['smile', 'grin', 'neutral', 'smirk', 'open', 'pout'] as const;
export const AVATAR_FACIAL_HAIR = [
  'none',
  'stubble',
  'short-beard',
  'full-beard',
  'goatee',
  'mustache',
  'handlebar',
  'chin-strap',
  'sideburns',
] as const;
export const AVATAR_TOPS = [
  'tshirt',
  'tank',
  'shirt',
  'hoodie',
  'jacket',
  'sweater',
  'blazer',
  'sport-top',
  'dress',
  'gown',
] as const;
export const AVATAR_BOTTOMS = ['jeans', 'chinos', 'joggers', 'trousers', 'shorts', 'skirt'] as const;
export const AVATAR_SHOES = ['sneakers', 'boots', 'formal', 'sandals'] as const;
export const AVATAR_ACCESSORIES = [
  'glasses',
  'sunglasses',
  'earrings',
  'necklace',
  'hat',
  'cap',
  'beanie',
  'headphones',
  'watch',
  'nose-ring',
  'beauty-mark',
] as const;

export type AvatarBodyType = (typeof AVATAR_BODY_TYPES)[number];
export type AvatarFaceShape = (typeof AVATAR_FACE_SHAPES)[number];
export type AvatarJawline = (typeof AVATAR_JAWLINES)[number];
export type AvatarChin = (typeof AVATAR_CHINS)[number];
export type AvatarCheeks = (typeof AVATAR_CHEEKS)[number];
export type AvatarHairStyle = (typeof AVATAR_HAIR_STYLES)[number];
export type AvatarEyeShape = (typeof AVATAR_EYE_SHAPES)[number];
export type AvatarEyebrows = (typeof AVATAR_EYEBROWS)[number];
export type AvatarEyelashes = (typeof AVATAR_EYELASHES)[number];
export type AvatarEyeDetails = (typeof AVATAR_EYE_DETAILS)[number];
export type AvatarNoseShape = (typeof AVATAR_NOSE_SHAPES)[number];
export type AvatarMouthShape = (typeof AVATAR_MOUTH_SHAPES)[number];
export type AvatarFacialHair = (typeof AVATAR_FACIAL_HAIR)[number];
export type AvatarTop = (typeof AVATAR_TOPS)[number];
export type AvatarBottom = (typeof AVATAR_BOTTOMS)[number];
export type AvatarShoes = (typeof AVATAR_SHOES)[number];
export type AvatarAccessory = (typeof AVATAR_ACCESSORIES)[number];

export interface AvatarConfig {
  version: number;
  // Body
  bodyType: AvatarBodyType;
  height: number;
  legLength: number;
  shoulderWidth: number;
  skinTone: string;
  // Face
  faceShape: AvatarFaceShape;
  faceWidth: number;
  faceLength: number;
  jawline: AvatarJawline;
  cheeks: AvatarCheeks;
  chin: AvatarChin;
  forehead: number;
  // Hair
  hairStyle: AvatarHairStyle;
  hairColor: string;
  // Eyes
  eyeShape: AvatarEyeShape;
  eyeSize: number;
  eyeSpacing: number;
  eyeColor: string;
  eyebrows: AvatarEyebrows;
  eyelashes: AvatarEyelashes;
  eyeDetails: AvatarEyeDetails;
  // Nose & mouth
  noseShape: AvatarNoseShape;
  noseSize: number;
  noseWidth: number;
  mouthShape: AvatarMouthShape;
  lipSize: number;
  lipColor: string;
  // Facial hair
  facialHair: AvatarFacialHair;
  facialHairColor: string;
  // Clothing
  top: AvatarTop;
  topColor: string;
  bottom: AvatarBottom;
  bottomColor: string;
  shoes: AvatarShoes;
  shoesColor: string;
  // Accessories
  accessories: AvatarAccessory[];
  accessoryColor: string;
  // Scene
  background: string;
}

export type AvatarEnumKey = {
  [K in keyof AvatarConfig]: AvatarConfig[K] extends string ? (string extends AvatarConfig[K] ? never : K) : never;
}[keyof AvatarConfig];

export const AVATAR_ENUM_OPTIONS = {
  bodyType: AVATAR_BODY_TYPES,
  faceShape: AVATAR_FACE_SHAPES,
  jawline: AVATAR_JAWLINES,
  cheeks: AVATAR_CHEEKS,
  chin: AVATAR_CHINS,
  hairStyle: AVATAR_HAIR_STYLES,
  eyeShape: AVATAR_EYE_SHAPES,
  eyebrows: AVATAR_EYEBROWS,
  eyelashes: AVATAR_EYELASHES,
  eyeDetails: AVATAR_EYE_DETAILS,
  noseShape: AVATAR_NOSE_SHAPES,
  mouthShape: AVATAR_MOUTH_SHAPES,
  facialHair: AVATAR_FACIAL_HAIR,
  top: AVATAR_TOPS,
  bottom: AVATAR_BOTTOMS,
  shoes: AVATAR_SHOES,
} as const satisfies Record<AvatarEnumKey, readonly string[]>;

export type AvatarSliderKey =
  | 'height'
  | 'legLength'
  | 'shoulderWidth'
  | 'faceWidth'
  | 'faceLength'
  | 'forehead'
  | 'eyeSize'
  | 'eyeSpacing'
  | 'noseSize'
  | 'noseWidth'
  | 'lipSize';

// Every slider is a multiplier around 1 (the "neutral" proportion).
export const AVATAR_SLIDER_RANGES: Record<AvatarSliderKey, { min: number; max: number }> = {
  height: { min: 0.92, max: 1.08 },
  legLength: { min: 0.9, max: 1.1 },
  shoulderWidth: { min: 0.85, max: 1.2 },
  faceWidth: { min: 0.88, max: 1.12 },
  faceLength: { min: 0.9, max: 1.1 },
  forehead: { min: 0.85, max: 1.15 },
  eyeSize: { min: 0.8, max: 1.25 },
  eyeSpacing: { min: 0.85, max: 1.15 },
  noseSize: { min: 0.8, max: 1.25 },
  noseWidth: { min: 0.8, max: 1.3 },
  lipSize: { min: 0.8, max: 1.3 },
};

export const AVATAR_COLOR_KEYS = [
  'skinTone',
  'hairColor',
  'eyeColor',
  'lipColor',
  'facialHairColor',
  'topColor',
  'bottomColor',
  'shoesColor',
  'accessoryColor',
  'background',
] as const;
export type AvatarColorKey = (typeof AVATAR_COLOR_KEYS)[number];

// Accessories that occupy the same spot cannot be worn together.
export const AVATAR_ACCESSORY_SLOTS: Partial<Record<AvatarAccessory, string>> = {
  glasses: 'eyes',
  sunglasses: 'eyes',
  hat: 'head',
  cap: 'head',
  beanie: 'head',
  headphones: 'head',
};

export const AVATAR_PALETTES = {
  skinTone: ['#FBE3D0', '#F6D0B1', '#EDBB93', '#E0A879', '#C98E5E', '#B07546', '#8E5A35', '#6E4226', '#4F2E1A', '#3A2214'],
  hairColor: ['#0F0D0C', '#2B2118', '#4A3222', '#6B4428', '#8E5B34', '#B27A45', '#D6A867', '#E9CB8F', '#A23A1E', '#C9C4BE', '#F2F0EC', '#5B3E8C', '#2C6BB5', '#D14D7A', '#3E8E66'],
  eyeColor: ['#3B2414', '#5C3A21', '#7A5230', '#9A7B3C', '#5E7A3A', '#4E8A6E', '#3E6E9E', '#6A8FB8', '#8A8F96'],
  lipColor: ['#C87C74', '#B5655E', '#D88A8A', '#E06A7A', '#B8324A', '#8E2B3A', '#A86B5A', '#7A4A3E', '#E8A39A'],
  clothing: ['#1F1B16', '#F4F1EA', '#8A8378', '#2F3E5C', '#3E5C8A', '#7FA7C9', '#2F5D46', '#7C8A4E', '#B8622E', '#C8A24A', '#8E2B3A', '#D98FA0', '#6A4C93', '#E6D3B3', '#C1121F', '#F2C14E'],
  accessory: ['#1F1B16', '#C8A24A', '#C0C4CA', '#B8622E', '#8E2B3A', '#2F3E5C', '#F4F1EA', '#2F5D46'],
  background: ['#F3E9DC', '#EAD8C3', '#E3ECF5', '#E6F0E4', '#F5E1E6', '#ECE6F6', '#FFF4D6', '#2A251D', '#1E2733', '#DDE5E8'],
} as const;

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  version: AVATAR_CONFIG_VERSION,
  bodyType: 'average',
  height: 1,
  legLength: 1,
  shoulderWidth: 1,
  skinTone: '#E0A879',
  faceShape: 'oval',
  faceWidth: 1,
  faceLength: 1,
  jawline: 'soft',
  cheeks: 'natural',
  chin: 'round',
  forehead: 1,
  hairStyle: 'short',
  hairColor: '#2B2118',
  eyeShape: 'almond',
  eyeSize: 1,
  eyeSpacing: 1,
  eyeColor: '#5C3A21',
  eyebrows: 'natural',
  eyelashes: 'natural',
  eyeDetails: 'none',
  noseShape: 'straight',
  noseSize: 1,
  noseWidth: 1,
  mouthShape: 'smile',
  lipSize: 1,
  lipColor: '#C87C74',
  facialHair: 'none',
  facialHairColor: '#2B2118',
  top: 'tshirt',
  topColor: '#2F3E5C',
  bottom: 'jeans',
  bottomColor: '#3E5C8A',
  shoes: 'sneakers',
  shoesColor: '#F4F1EA',
  accessories: [],
  accessoryColor: '#1F1B16',
  background: '#F3E9DC',
};

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export interface AvatarValidationResult {
  ok: boolean;
  errors: string[];
  value?: AvatarConfig;
}

function isAccessory(value: unknown): value is AvatarAccessory {
  return typeof value === 'string' && (AVATAR_ACCESSORIES as readonly string[]).includes(value);
}

/**
 * Strictly validates an untrusted avatar config. Unknown keys are dropped,
 * missing keys fall back to the default, and any invalid value is reported.
 */
export function validateAvatarConfig(input: unknown): AvatarValidationResult {
  const errors: string[] = [];
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ok: false, errors: ['avatar config must be an object'] };
  }
  const raw = input as Record<string, unknown>;
  const result: AvatarConfig = { ...DEFAULT_AVATAR_CONFIG, accessories: [] };

  for (const [key, options] of Object.entries(AVATAR_ENUM_OPTIONS) as [AvatarEnumKey, readonly string[]][]) {
    if (raw[key] === undefined) continue;
    if (typeof raw[key] !== 'string' || !options.includes(raw[key] as string)) {
      errors.push(`${key} must be one of: ${options.join(', ')}`);
      continue;
    }
    (result as unknown as Record<string, unknown>)[key] = raw[key];
  }

  for (const [key, range] of Object.entries(AVATAR_SLIDER_RANGES) as [AvatarSliderKey, { min: number; max: number }][]) {
    if (raw[key] === undefined) continue;
    const value = raw[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < range.min || value > range.max) {
      errors.push(`${key} must be a number between ${range.min} and ${range.max}`);
      continue;
    }
    result[key] = Math.round(value * 1000) / 1000;
  }

  for (const key of AVATAR_COLOR_KEYS) {
    if (raw[key] === undefined) continue;
    if (typeof raw[key] !== 'string' || !HEX_COLOR.test(raw[key] as string)) {
      errors.push(`${key} must be a #RRGGBB hex color`);
      continue;
    }
    result[key] = (raw[key] as string).toUpperCase();
  }

  if (raw.accessories !== undefined) {
    if (!Array.isArray(raw.accessories) || !raw.accessories.every(isAccessory)) {
      errors.push(`accessories must be a list of: ${AVATAR_ACCESSORIES.join(', ')}`);
    } else {
      const unique = Array.from(new Set(raw.accessories));
      const usedSlots = new Set<string>();
      for (const accessory of unique) {
        const slot = AVATAR_ACCESSORY_SLOTS[accessory];
        if (slot && usedSlots.has(slot)) {
          errors.push(`only one accessory can be worn on the ${slot}`);
          break;
        }
        if (slot) usedSlots.add(slot);
      }
      result.accessories = unique;
    }
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, errors: [], value: result };
}
