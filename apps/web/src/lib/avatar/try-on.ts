import type { AvatarAccessory, AvatarConfig } from '@libas/shared';
import { colorNameToHex } from '@/lib/colors';
import type { LocalizedText, ProductType } from '@/types';

/*
 * Turns a catalogue product into a description of the garment the 3D avatar
 * wears: its cut, sleeves, neckline and fabric pattern, read from the product
 * type and every translation of its name and description. A grey "Polo piqué"
 * becomes a short-sleeved polo with a collar, placket and piqué knit.
 */

export type GarmentPattern = 'solid' | 'stripes' | 'checks' | 'floral' | 'denim' | 'knit' | 'pique' | 'quilted';

export type TopCut = 'tshirt' | 'tank' | 'polo' | 'shirt' | 'sweater' | 'hoodie' | 'jacket' | 'puffer' | 'blazer';
export type DressCut = 'dress' | 'gown';
export type BottomCut = 'jeans' | 'chinos' | 'joggers' | 'trousers' | 'shorts' | 'skirt';
export type ShoeCut = 'sneakers' | 'boots' | 'formal' | 'heels' | 'sandals';
export type AccessoryCut = AvatarAccessory | 'belt' | 'bag';

export type Neckline = 'crew' | 'v' | 'polo' | 'shirt' | 'hood' | 'lapel' | 'stand' | 'scoop';

export type GarmentSpec =
  | { slot: 'top'; cut: TopCut; sleeves: 'none' | 'short' | 'long'; neckline: Neckline; pattern: GarmentPattern; color: string }
  | { slot: 'dress'; cut: DressCut; sleeves: 'none' | 'short' | 'long'; neckline: Neckline; pattern: GarmentPattern; color: string }
  | { slot: 'bottom'; cut: BottomCut; pattern: GarmentPattern; color: string }
  | { slot: 'shoes'; cut: ShoeCut; color: string }
  | { slot: 'accessory'; cut: AccessoryCut; color: string };

/** A complete outfit for the 3D avatar. `dress` takes the place of top + bottom. */
export interface Outfit {
  top: Extract<GarmentSpec, { slot: 'top' }> | null;
  dress: Extract<GarmentSpec, { slot: 'dress' }> | null;
  bottom: Extract<GarmentSpec, { slot: 'bottom' }> | null;
  shoes: Extract<GarmentSpec, { slot: 'shoes' }> | null;
  accessories: Extract<GarmentSpec, { slot: 'accessory' }>[];
}

const has = (text: string, ...words: string[]) => words.some((word) => text.includes(word));

function textOf(value: LocalizedText | string | undefined | null) {
  if (!value) return '';
  return (typeof value === 'string' ? value : Object.values(value).join(' | ')).toLowerCase();
}

function patternOf(text: string, fallback: GarmentPattern = 'solid'): GarmentPattern {
  if (has(text, 'rayé', 'raye', 'rayure', 'marinière', 'mariniere', 'stripe', 'striped')) return 'stripes';
  if (has(text, 'carreau', 'à carreaux', 'vichy', 'tartan', 'plaid', 'check', 'gingham')) return 'checks';
  if (has(text, 'fleur', 'fleuri', 'floral', 'flower', 'liberty')) return 'floral';
  if (has(text, 'torsadé', 'torsade', 'cable', 'tricot', 'knit')) return 'knit';
  if (has(text, 'piqué', 'pique')) return 'pique';
  if (has(text, 'doudoune', 'matelassé', 'matelasse', 'puffer', 'quilted')) return 'quilted';
  if (has(text, 'jean', 'denim')) return 'denim';
  return fallback;
}

export interface ProductLike {
  type: ProductType;
  name: LocalizedText | string;
  description?: LocalizedText | string | null;
}

/**
 * The garment a product becomes on the avatar. Returns null only when the
 * product truly has no wearable equivalent.
 */
export function garmentForProduct(product: ProductLike, colorName: string): GarmentSpec | null {
  const name = textOf(product.name);
  const all = `${name} | ${textOf(product.description)}`;
  const color = colorNameToHex(colorName);

  switch (product.type) {
    case 'pull': {
      if (has(name, 'capuche', 'hoodie', 'hooded', 'sweat')) {
        return { slot: 'top', cut: 'hoodie', sleeves: 'long', neckline: 'hood', pattern: patternOf(all), color };
      }
      const neckline: Neckline = has(name, 'col v', 'v-neck', 'v neck') ? 'v' : has(name, 'col roulé', 'roule', 'turtleneck') ? 'stand' : 'crew';
      return { slot: 'top', cut: 'sweater', sleeves: 'long', neckline, pattern: patternOf(all, 'knit'), color };
    }
    case 'chemise': {
      if (has(name, 'polo')) {
        return { slot: 'top', cut: 'polo', sleeves: 'short', neckline: 'polo', pattern: patternOf(all, 'pique'), color };
      }
      if (has(name, 't-shirt', 'tee-shirt', 'tshirt', 'tee ')) {
        return { slot: 'top', cut: 'tshirt', sleeves: 'short', neckline: has(name, 'col v') ? 'v' : 'crew', pattern: patternOf(all), color };
      }
      if (has(name, 'débardeur', 'debardeur', 'tank')) {
        return { slot: 'top', cut: 'tank', sleeves: 'none', neckline: 'scoop', pattern: patternOf(all), color };
      }
      const short = has(all, 'manches courtes', 'short sleeve', 'short-sleeve');
      return { slot: 'top', cut: 'shirt', sleeves: short ? 'short' : 'long', neckline: 'shirt', pattern: patternOf(all), color };
    }
    case 'veste':
      if (has(name, 'blazer', 'tailleur', 'costume', 'suit')) {
        return { slot: 'top', cut: 'blazer', sleeves: 'long', neckline: 'lapel', pattern: patternOf(all), color };
      }
      if (has(name, 'doudoune', 'puffer', 'matelass')) {
        return { slot: 'top', cut: 'puffer', sleeves: 'long', neckline: 'stand', pattern: 'quilted', color };
      }
      return { slot: 'top', cut: 'jacket', sleeves: 'long', neckline: 'shirt', pattern: patternOf(all), color };
    case 'robe': {
      const long = has(name, 'longue', 'soirée', 'soiree', 'gala', 'maxi', 'gown', 'evening', 'long ');
      const sleeves = has(all, 'manches longues', 'long sleeve') ? 'long' : has(all, 'bretelle', 'strap', 'sans manches') ? 'none' : 'short';
      return { slot: 'dress', cut: long ? 'gown' : 'dress', sleeves, neckline: has(name, 'col v') ? 'v' : 'scoop', pattern: patternOf(all), color };
    }
    case 'pantalon':
      if (has(name, 'jupe', 'skirt')) return { slot: 'bottom', cut: 'skirt', pattern: patternOf(all), color };
      if (has(name, 'short', 'bermuda')) return { slot: 'bottom', cut: 'shorts', pattern: patternOf(all), color };
      if (has(name, 'jogger', 'jogging', 'survêtement', 'survetement', 'sweatpant')) {
        return { slot: 'bottom', cut: 'joggers', pattern: patternOf(all), color };
      }
      if (has(name, 'jean', 'denim')) return { slot: 'bottom', cut: 'jeans', pattern: 'denim', color };
      if (has(name, 'chino')) return { slot: 'bottom', cut: 'chinos', pattern: patternOf(all), color };
      return { slot: 'bottom', cut: 'trousers', pattern: patternOf(all), color };
    case 'chaussure':
      if (has(name, 'botte', 'bottine', 'boot')) return { slot: 'shoes', cut: 'boots', color };
      if (has(name, 'sandale', 'sandal', 'tong', 'claquette')) return { slot: 'shoes', cut: 'sandals', color };
      if (has(name, 'escarpin', 'talon', 'heel', 'stiletto')) return { slot: 'shoes', cut: 'heels', color };
      if (has(name, 'mocassin', 'derby', 'richelieu', 'loafer', 'oxford')) return { slot: 'shoes', cut: 'formal', color };
      return { slot: 'shoes', cut: 'sneakers', color };
    case 'accessoire':
    default: {
      const accessory = ((): AccessoryCut | null => {
        if (has(name, 'ceinture', 'belt')) return 'belt';
        if (has(name, 'sac', 'bag', 'pochette', 'cabas', 'tote')) return 'bag';
        if (has(name, 'lunettes de soleil', 'sunglasses', 'solaire')) return 'sunglasses';
        if (has(name, 'lunettes', 'glasses')) return 'glasses';
        if (has(name, 'bonnet', 'beanie')) return 'beanie';
        if (has(name, 'casquette', 'cap')) return 'cap';
        if (has(name, 'chapeau', 'hat', 'fedora')) return 'hat';
        if (has(name, 'montre', 'watch')) return 'watch';
        if (has(name, 'collier', 'necklace', 'pendentif', 'chaîne', 'chaine')) return 'necklace';
        if (has(name, "boucles d'oreille", 'boucle', 'earring')) return 'earrings';
        if (has(name, 'casque', 'headphone')) return 'headphones';
        return null;
      })();
      return accessory ? { slot: 'accessory', cut: accessory, color } : null;
    }
  }
}

/** The outfit the person designed in the avatar studio, in 3D terms. */
export function outfitFromAvatar(config: AvatarConfig): Outfit {
  const topColor = config.topColor;
  const top: Outfit['top'] = (() => {
    switch (config.top) {
      case 'tank':
        return { slot: 'top', cut: 'tank', sleeves: 'none', neckline: 'scoop', pattern: 'solid', color: topColor };
      case 'shirt':
        return { slot: 'top', cut: 'shirt', sleeves: 'long', neckline: 'shirt', pattern: 'solid', color: topColor };
      case 'hoodie':
        return { slot: 'top', cut: 'hoodie', sleeves: 'long', neckline: 'hood', pattern: 'solid', color: topColor };
      case 'jacket':
        return { slot: 'top', cut: 'jacket', sleeves: 'long', neckline: 'shirt', pattern: 'solid', color: topColor };
      case 'sweater':
        return { slot: 'top', cut: 'sweater', sleeves: 'long', neckline: 'crew', pattern: 'knit', color: topColor };
      case 'blazer':
        return { slot: 'top', cut: 'blazer', sleeves: 'long', neckline: 'lapel', pattern: 'solid', color: topColor };
      case 'sport-top':
      case 'tshirt':
        return { slot: 'top', cut: 'tshirt', sleeves: 'short', neckline: 'crew', pattern: 'solid', color: topColor };
      default:
        return null;
    }
  })();
  const isDress = config.top === 'dress' || config.top === 'gown';
  return {
    top,
    dress: isDress
      ? { slot: 'dress', cut: config.top === 'gown' ? 'gown' : 'dress', sleeves: 'short', neckline: 'scoop', pattern: 'solid', color: topColor }
      : null,
    bottom: isDress ? null : { slot: 'bottom', cut: config.bottom, pattern: config.bottom === 'jeans' ? 'denim' : 'solid', color: config.bottomColor },
    shoes: { slot: 'shoes', cut: config.shoes, color: config.shoesColor },
    accessories: config.accessories.map((cut) => ({ slot: 'accessory' as const, cut, color: config.accessoryColor })),
  };
}

const HEAD_ITEMS: AccessoryCut[] = ['hat', 'cap', 'beanie', 'headphones'];
const EYE_ITEMS: AccessoryCut[] = ['glasses', 'sunglasses'];

/** The person's own outfit with the pieces being tried on put on top. */
export function tryOnOutfit(base: Outfit, pieces: GarmentSpec[]): Outfit {
  const next: Outfit = { ...base, accessories: [...base.accessories] };
  for (const piece of pieces) {
    switch (piece.slot) {
      case 'top':
        next.top = piece;
        if (next.dress) {
          next.dress = null;
          next.bottom ??= { slot: 'bottom', cut: 'jeans', pattern: 'denim', color: '#3E5C8A' };
        }
        break;
      case 'dress':
        next.dress = piece;
        next.top = null;
        next.bottom = null;
        break;
      case 'bottom':
        next.bottom = piece;
        if (next.dress) {
          next.dress = null;
          next.top ??= { slot: 'top', cut: 'tshirt', sleeves: 'short', neckline: 'crew', pattern: 'solid', color: '#F4F1EA' };
        }
        break;
      case 'shoes':
        next.shoes = piece;
        break;
      case 'accessory': {
        const group = HEAD_ITEMS.includes(piece.cut) ? HEAD_ITEMS : EYE_ITEMS.includes(piece.cut) ? EYE_ITEMS : [piece.cut];
        next.accessories = [...next.accessories.filter((a) => !group.includes(a.cut)), piece];
        break;
      }
    }
  }
  return next;
}
