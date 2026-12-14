/**
 * One-off data fix: the demo catalog's photos did not match the products
 * (the "Black leather belt" showed a backpack, the "Camel cable-knit sweater"
 * a black T-shirt, …). The fitting room and the AI try-on both copy the
 * product photo, so it has to show the actual item.
 *
 * Replaces each listed product's photos with a matching free-licence Unsplash
 * photo (https://unsplash.com/license). Products not listed keep their photos.
 *
 * Run: npx ts-node -r tsconfig-paths/register src/catalog/migrations/2026-12-product-photos.ts
 */
import '../../config/dns-fallback';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppModule } from '../../app.module';
import { Product } from '../schemas/product.schema';

const PHOTOS: Record<string, string> = {
  'enfant-bonnet-gris': 'photo-1606453641269-93c4e1e8bcba',
  'enfant-chemise-carreaux-garcon': 'photo-1779907391045-002a6cafefa2',
  'enfant-chemise-unie-blanche': 'photo-1603252109612-24fa03d145c8',
  'enfant-jean-bleu': 'photo-1714729382668-7bc3bb261662',
  'enfant-jogger-gris': 'photo-1789110520164-2389992e5d0f',
  'enfant-pull-capuche-camel': 'photo-1691132615844-b013a05b51e7',
  'enfant-pull-raye': 'photo-1773747203070-fb053b12af82',
  'enfant-robe-fleurie-fille': 'photo-1513791149369-f88da26c8e93',
  'enfant-veste-doudoune': 'photo-1769689387719-f11faac08cbe',
  'femme-chemise-soie-blanche': 'photo-1704775991298-38b9139fdad9',
  'femme-escarpins-talons-noir': 'photo-1596703263926-eb0762ee17e4',
  'femme-jean-droit-bleu': 'photo-1714143136372-ddaf8b606da7',
  'femme-pantalon-tailleur-noir': 'photo-1789110520755-058df30bf9cb',
  'femme-pull-col-v-gris': 'photo-1611261965205-71f870cac6e1',
  'femme-pull-torsade-beige': 'photo-1785333175546-1bcefb03ac28',
  'femme-robe-fleurie-ete': 'photo-1762154057377-cc9d3dd6900c',
  'femme-robe-longue-marine': 'photo-1678988281129-28e9fa5e8637',
  'femme-sac-main-beige': 'photo-1786872814428-1f0d8d685217',
  'femme-veste-tailleur-camel': 'photo-1781433858503-e8c210dc0d24',
  'homme-ceinture-cuir-noir': 'photo-1752386341161-de2b02ea1f50',
  'homme-chemise-oxford-bleu': 'photo-1793984490748-ff1ceded8662',
  'homme-jean-slim-noir': 'photo-1718252540617-6ecda2b56b57',
  'homme-pantalon-chino-beige': 'photo-1795295533237-f899f4c70320',
  'homme-polo-pique-gris': 'photo-1586363090844-099253d6a1cb',
  'homme-pull-col-rond-gris': 'photo-1736975540998-0e667d02476e',
  'homme-pull-torsade-camel': 'photo-1603045720683-5c6840a8eeca',
  'homme-veste-blazer-marine': 'photo-1717730798581-0061672774e9',
  'homme-veste-jean-bleu': 'photo-1611312449408-fcece27cdbb7',
};

const url = (id: string) => `https://images.unsplash.com/${id}?w=800&q=80`;

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const productModel = app.get<Model<Product>>(getModelToken(Product.name));

  let updated = 0;
  const missing: string[] = [];
  for (const [slug, photo] of Object.entries(PHOTOS)) {
    const result = await productModel.updateOne({ slug }, { $set: { images: [url(photo)] } });
    if (result.matchedCount === 0) missing.push(slug);
    else updated += result.modifiedCount;
  }

  console.log(`Product photos: ${updated} updated, ${missing.length} not found${missing.length ? ` (${missing.join(', ')})` : ''}.`);
  await app.close();
}

bootstrap().catch((error) => {
  console.error('Photo migration failed', error);
  process.exit(1);
});
