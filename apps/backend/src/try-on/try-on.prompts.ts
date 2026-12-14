import type { AvatarConfig } from '@libas/shared';

/** Everything the prompts need to know about one product. */
export interface TryOnGarment {
  name: string;
  description: string;
  type: string;
  color: string | null;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lightness([r, g, b]: [number, number, number]): number {
  return (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
}

export function describeSkin(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return 'medium';
  const l = lightness(rgb);
  if (l > 0.82) return 'very fair';
  if (l > 0.7) return 'fair';
  if (l > 0.58) return 'light olive';
  if (l > 0.46) return 'medium tan';
  if (l > 0.34) return 'brown';
  if (l > 0.22) return 'dark brown';
  return 'deep dark brown';
}

export function describeHairColor(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return 'dark brown';
  const [r, g, b] = rgb;
  const l = lightness(rgb);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const saturation = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
  if (saturation < 0.12) {
    if (l > 0.8) return 'white';
    if (l > 0.55) return 'grey';
    return l < 0.15 ? 'black' : 'dark grey';
  }
  if (b > r && b > g) return l > 0.5 ? 'pastel blue dyed' : 'blue-black';
  if (g > r && g > b) return 'green dyed';
  if (r > 150 && b > 150 && g < 120) return 'pink dyed';
  if (l < 0.13) return 'black';
  if (l < 0.25) return 'dark brown';
  if (r > 150 && g < 90) return 'copper red';
  if (l > 0.62 && r > 180 && g > 150) return 'blonde';
  if (l > 0.45) return 'light brown';
  return 'chestnut brown';
}

const HAIR: Record<string, string> = {
  bald: 'a clean-shaven bald head',
  buzz: 'a very short buzz cut',
  short: 'short neat hair',
  crew: 'a short crew cut',
  quiff: 'a styled quiff',
  'side-part': 'short hair with a side part',
  'curly-short': 'short curly hair',
  wavy: 'medium-length wavy hair',
  bob: 'a chin-length bob',
  'long-straight': 'long straight hair',
  'long-wavy': 'long wavy hair',
  'curly-long': 'long curly hair',
  afro: 'a full rounded afro',
  ponytail: 'hair tied in a ponytail',
  bun: 'hair tied in a bun',
  braids: 'long braids',
  mohawk: 'a mohawk',
};

const FACIAL_HAIR: Record<string, string> = {
  none: '',
  stubble: 'light stubble',
  'short-beard': 'a short trimmed beard',
  'full-beard': 'a full beard',
  goatee: 'a goatee',
  mustache: 'a mustache',
  handlebar: 'a handlebar mustache',
  'chin-strap': 'a chin-strap beard',
  sideburns: 'long sideburns',
};

const BODY: Record<string, string> = {
  slim: 'a slim build',
  average: 'an average build',
  athletic: 'an athletic, toned build',
  curvy: 'a curvy build',
  plus: 'a plus-size build',
};

const PERSON: Record<string, string> = {
  male: 'a young adult man',
  female: 'a young adult woman',
};

/** A text description of the person the avatar stands for. */
export function describePerson(config: AvatarConfig, gender: string | null): string {
  const facialHair = FACIAL_HAIR[config.facialHair] ?? '';
  const hairStyle = HAIR[config.hairStyle] ?? 'short neat hair';
  const hair =
    config.hairStyle === 'bald' ? hairStyle : `${describeHairColor(config.hairColor)} hair (${hairStyle})`;
  const parts = [
    `${PERSON[gender ?? ''] ?? 'a young adult person'} with ${describeSkin(config.skinTone)} skin`,
    `${BODY[config.bodyType] ?? 'an average build'}`,
    hair,
  ];
  if (facialHair) parts.push(facialHair);
  if (config.accessories.includes('glasses')) parts.push('wearing glasses');
  return parts.join(', ');
}

/** Prompt for the base photo every outfit is drawn on. */
export function modelPhotoPrompt(config: AvatarConfig, gender: string | null): string {
  return [
    `Full-body fashion photograph of ${describePerson(config, gender)}.`,
    'Standing straight facing the camera, arms relaxed at the sides, whole body visible from head to shoes, centred.',
    'Wearing a plain fitted white T-shirt, plain light grey trousers and plain white sneakers.',
    'Plain light grey studio background, soft diffused studio lighting, gentle floor shadow.',
    'Photorealistic, natural skin texture, sharp focus, 3:4 portrait framing. No text, no logo, no watermark.',
  ].join(' ');
}

/** Prompt that dresses the person in image 1 with the products in images 2…n. */
export function outfitPrompt(garments: TryOnGarment[]): string {
  const list = garments
    .map((g, i) => {
      const colour = g.color ? ` in ${g.color}` : '';
      return `Image ${i + 2}: "${g.name}"${colour} (${g.type}) — ${g.description}`;
    })
    .join('\n');
  return [
    'Image 1 is a photo of a person. The other images are product photos from a clothing shop.',
    'Edit image 1 so the same person wears exactly these products, copying each one faithfully: same garment type, cut, collar, sleeves, length, colour, fabric texture, pattern, buttons, logos and details as in its product photo.',
    'Use only the product itself from each product photo; ignore any model, mannequin, hanger or background in it.',
    'Every listed item must be clearly visible (bags held in a hand or on the shoulder, belts at the waist, shoes on the feet). Clothing from image 1 that a product replaces is removed; anything not replaced stays.',
    'Keep the person identical: same face, skin tone, hair, body shape, pose and camera framing. Keep the plain light grey studio background and lighting. Full body visible, photorealistic, natural fabric folds and drape.',
    'Products:',
    list,
  ].join('\n');
}
