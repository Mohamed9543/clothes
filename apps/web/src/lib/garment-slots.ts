import type { ProductType } from '@/types';
import { garmentForProduct, type ProductLike } from '@/lib/avatar/try-on';

/**
 * Where a piece sits on the body. Pieces in the same slot replace each other;
 * accessories are split by where they are worn so a belt, a bag and a watch
 * can be tried together, while two hats (or a hat and a cap) cannot.
 */
export type GarmentSlot = 'upper' | 'lower' | 'feet' | 'accessory' | 'waist' | 'bag' | 'wrist';

export const GARMENT_SLOTS: GarmentSlot[] = ['upper', 'lower', 'feet', 'waist', 'bag', 'wrist', 'accessory'];

// 'robe' is a full-body garment — it occupies both 'upper' and 'lower' at
// once rather than getting a slot of its own.
export function slotsForType(type: ProductType): GarmentSlot[] {
  switch (type) {
    case 'pull':
    case 'chemise':
    case 'veste':
      return ['upper'];
    case 'robe':
      return ['upper', 'lower'];
    case 'pantalon':
      return ['lower'];
    case 'chaussure':
      return ['feet'];
    case 'accessoire':
    default:
      return ['accessory'];
  }
}

/** Like slotsForType, but tells accessories apart by what they are. */
export function slotsForProduct(product: ProductLike): GarmentSlot[] {
  if (product.type !== 'accessoire') return slotsForType(product.type);
  const spec = garmentForProduct(product, '');
  if (spec?.slot !== 'accessory') return ['accessory'];
  if (spec.cut === 'belt') return ['waist'];
  if (spec.cut === 'bag') return ['bag'];
  if (spec.cut === 'watch') return ['wrist'];
  return ['accessory'];
}
