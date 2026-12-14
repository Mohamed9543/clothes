import {
  AVATAR_ACCESSORIES,
  AVATAR_ENUM_OPTIONS,
  AVATAR_PALETTES,
  type AvatarColorKey,
  type AvatarConfig,
  type AvatarEnumKey,
  type AvatarSliderKey,
} from '@libas/shared';
import type { AvatarView } from './avatar-svg';

export type CategoryId = 'body' | 'face' | 'hair' | 'eyes' | 'noseMouth' | 'facialHair' | 'clothing' | 'accessories';

export type StudioSection =
  | { kind: 'options'; field: AvatarEnumKey; view: AvatarView; tall?: boolean }
  | { kind: 'slider'; field: AvatarSliderKey }
  | { kind: 'colors'; field: AvatarColorKey; palette: readonly string[] }
  | { kind: 'accessories' }
  | { kind: 'outfits' };

export interface StudioCategory {
  id: CategoryId;
  sections: StudioSection[];
  /** Fields restored by "Reset category". */
  fields: (keyof AvatarConfig)[];
  /** Preferred preview framing while this category is open. */
  focus: AvatarView;
}

const clothing = AVATAR_PALETTES.clothing;

export const STUDIO_CATEGORIES: StudioCategory[] = [
  {
    id: 'body',
    focus: 'full',
    sections: [
      { kind: 'options', field: 'bodyType', view: 'full', tall: true },
      { kind: 'colors', field: 'skinTone', palette: AVATAR_PALETTES.skinTone },
      { kind: 'slider', field: 'height' },
      { kind: 'slider', field: 'legLength' },
      { kind: 'slider', field: 'shoulderWidth' },
      { kind: 'colors', field: 'background', palette: AVATAR_PALETTES.background },
    ],
    fields: ['bodyType', 'skinTone', 'height', 'legLength', 'shoulderWidth', 'background'],
  },
  {
    id: 'face',
    focus: 'head',
    sections: [
      { kind: 'options', field: 'faceShape', view: 'head' },
      { kind: 'slider', field: 'faceWidth' },
      { kind: 'slider', field: 'faceLength' },
      { kind: 'options', field: 'jawline', view: 'head' },
      { kind: 'options', field: 'chin', view: 'head' },
      { kind: 'options', field: 'cheeks', view: 'head' },
      { kind: 'slider', field: 'forehead' },
    ],
    fields: ['faceShape', 'faceWidth', 'faceLength', 'jawline', 'chin', 'cheeks', 'forehead'],
  },
  {
    id: 'hair',
    focus: 'bust',
    sections: [
      { kind: 'options', field: 'hairStyle', view: 'head' },
      { kind: 'colors', field: 'hairColor', palette: AVATAR_PALETTES.hairColor },
    ],
    fields: ['hairStyle', 'hairColor'],
  },
  {
    id: 'eyes',
    focus: 'head',
    sections: [
      { kind: 'options', field: 'eyeShape', view: 'head' },
      { kind: 'colors', field: 'eyeColor', palette: AVATAR_PALETTES.eyeColor },
      { kind: 'slider', field: 'eyeSize' },
      { kind: 'slider', field: 'eyeSpacing' },
      { kind: 'options', field: 'eyebrows', view: 'head' },
      { kind: 'options', field: 'eyelashes', view: 'head' },
      { kind: 'options', field: 'eyeDetails', view: 'head' },
    ],
    fields: ['eyeShape', 'eyeColor', 'eyeSize', 'eyeSpacing', 'eyebrows', 'eyelashes', 'eyeDetails'],
  },
  {
    id: 'noseMouth',
    focus: 'head',
    sections: [
      { kind: 'options', field: 'noseShape', view: 'head' },
      { kind: 'slider', field: 'noseSize' },
      { kind: 'slider', field: 'noseWidth' },
      { kind: 'options', field: 'mouthShape', view: 'head' },
      { kind: 'slider', field: 'lipSize' },
      { kind: 'colors', field: 'lipColor', palette: AVATAR_PALETTES.lipColor },
    ],
    fields: ['noseShape', 'noseSize', 'noseWidth', 'mouthShape', 'lipSize', 'lipColor'],
  },
  {
    id: 'facialHair',
    focus: 'head',
    sections: [
      { kind: 'options', field: 'facialHair', view: 'head' },
      { kind: 'colors', field: 'facialHairColor', palette: AVATAR_PALETTES.hairColor },
    ],
    fields: ['facialHair', 'facialHairColor'],
  },
  {
    id: 'clothing',
    focus: 'full',
    sections: [
      { kind: 'outfits' },
      { kind: 'options', field: 'top', view: 'top' },
      { kind: 'colors', field: 'topColor', palette: clothing },
      { kind: 'options', field: 'bottom', view: 'bottom' },
      { kind: 'colors', field: 'bottomColor', palette: clothing },
      { kind: 'options', field: 'shoes', view: 'shoes' },
      { kind: 'colors', field: 'shoesColor', palette: clothing },
    ],
    fields: ['top', 'topColor', 'bottom', 'bottomColor', 'shoes', 'shoesColor'],
  },
  {
    id: 'accessories',
    focus: 'bust',
    sections: [{ kind: 'accessories' }, { kind: 'colors', field: 'accessoryColor', palette: AVATAR_PALETTES.accessory }],
    fields: ['accessories', 'accessoryColor'],
  },
];

/** Outfit shortcuts: casual / sport / formal looks applied in one tap. */
export const OUTFIT_PRESETS: { id: 'casual' | 'sport' | 'formal' | 'street'; patch: Partial<AvatarConfig> }[] = [
  { id: 'casual', patch: { top: 'tshirt', topColor: '#F4F1EA', bottom: 'jeans', bottomColor: '#3E5C8A', shoes: 'sneakers', shoesColor: '#F4F1EA' } },
  { id: 'sport', patch: { top: 'sport-top', topColor: '#C1121F', bottom: 'shorts', bottomColor: '#1F1B16', shoes: 'sneakers', shoesColor: '#F4F1EA' } },
  { id: 'formal', patch: { top: 'blazer', topColor: '#1F1B16', bottom: 'trousers', bottomColor: '#1F1B16', shoes: 'formal', shoesColor: '#1F1B16' } },
  { id: 'street', patch: { top: 'hoodie', topColor: '#8A8378', bottom: 'joggers', bottomColor: '#1F1B16', shoes: 'sneakers', shoesColor: '#1F1B16' } },
];

export function optionsFor(field: AvatarEnumKey): readonly string[] {
  return AVATAR_ENUM_OPTIONS[field];
}

export const ACCESSORY_OPTIONS = AVATAR_ACCESSORIES;

/** Framing used for each accessory's thumbnail. */
export const ACCESSORY_VIEWS: Record<(typeof AVATAR_ACCESSORIES)[number], AvatarView> = {
  glasses: 'head',
  sunglasses: 'head',
  earrings: 'head',
  necklace: 'bust',
  hat: 'head',
  cap: 'head',
  beanie: 'head',
  headphones: 'head',
  watch: 'top',
  'nose-ring': 'head',
  'beauty-mark': 'head',
};
