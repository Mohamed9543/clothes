import { createHash, randomUUID } from 'crypto';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { ApiError, GoogleGenAI, Part } from '@google/genai';
import { Model, Types } from 'mongoose';
import { DEFAULT_AVATAR_CONFIG, validateAvatarConfig, type AvatarConfig } from '@libas/shared';
import { ProductsService } from '../catalog/products.service';
import { ProductType } from '../catalog/schemas/product.schema';
import { EnvConfig } from '../config/env.validation';
import { STORAGE_PROVIDER, type StorageProvider } from '../uploads/interfaces/storage-provider.interface';
import { UsersService } from '../users/users.service';
import { TryOnItemDto } from './dto/render-try-on.dto';
import { ImageSourceError, LoadedImage, loadImage } from './image-source';
import { TryOnRender, TryOnRenderDocument, TryOnRenderKind } from './schemas/try-on-render.schema';
import { TryOnGarment, modelPhotoPrompt, outfitPrompt } from './try-on.prompts';

/**
 * Error codes sent to the web app as the response `message`; it maps them to
 * translated text.
 */
export const TRY_ON_ERRORS = {
  notConfigured: 'TRYON_NOT_CONFIGURED',
  quota: 'TRYON_PROVIDER_QUOTA',
  dailyLimit: 'TRYON_DAILY_LIMIT',
  busy: 'TRYON_BUSY',
  disabled: 'TRYON_DISABLED',
  noImage: 'TRYON_NO_IMAGE',
  failed: 'TRYON_FAILED',
  productUnavailable: 'TRYON_PRODUCT_UNAVAILABLE',
} as const;

const TYPE_WORDS: Record<ProductType, string> = {
  [ProductType.PULL]: 'sweater / top',
  [ProductType.PANTALON]: 'trousers / bottoms',
  [ProductType.CHEMISE]: 'shirt / top',
  [ProductType.ROBE]: 'dress',
  [ProductType.VESTE]: 'jacket / outerwear',
  [ProductType.CHAUSSURE]: 'shoes',
  [ProductType.ACCESSOIRE]: 'accessory',
};

// Bump to invalidate cached renders when the prompts change meaningfully.
const PROMPT_VERSION = 1;

export interface TryOnStatus {
  configured: boolean;
  dailyLimit: number;
  remainingToday: number;
}

@Injectable()
export class TryOnService {
  private readonly logger = new Logger(TryOnService.name);
  private readonly client: GoogleGenAI | null;
  private readonly model: string;
  private readonly dailyLimit: number;
  private readonly allowedHosts: string[];
  private readonly inFlight = new Set<string>();

  constructor(
    configService: ConfigService<EnvConfig, true>,
    @InjectModel(TryOnRender.name) private readonly renderModel: Model<TryOnRenderDocument>,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
    private readonly usersService: UsersService,
    private readonly productsService: ProductsService,
  ) {
    const apiKey = configService.get('GEMINI_API_KEY', { infer: true });
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;
    this.model = configService.get('TRYON_IMAGE_MODEL', { infer: true });
    this.dailyLimit = configService.get('TRYON_DAILY_LIMIT', { infer: true });
    this.allowedHosts = configService
      .get('TRYON_IMAGE_HOSTS', { infer: true })
      .split(',')
      .map((host) => host.trim())
      .filter(Boolean);
  }

  async status(userId: string): Promise<TryOnStatus> {
    const used = await this.usedToday(userId);
    return {
      configured: this.client !== null,
      dailyLimit: this.dailyLimit,
      remainingToday: Math.max(0, this.dailyLimit - used),
    };
  }

  /** Returns a photo-real image of the user's avatar wearing the given products. */
  async render(userId: string, items: TryOnItemDto[]): Promise<{ imageUrl: string; cached: boolean }> {
    if (!this.client) throw new ServiceUnavailableException(TRY_ON_ERRORS.notConfigured);

    const user = await this.usersService.findById(userId);
    if (!user) throw new NotFoundException();
    if (user.avatarDisabled) throw new ForbiddenException(TRY_ON_ERRORS.disabled);

    const config = this.avatarConfigOf(user.avatarConfig);
    const garments = await this.loadGarments(items);

    const modelKey = this.hash({ v: PROMPT_VERSION, m: this.model, kind: 'model', config, gender: user.gender ?? null });
    const outfitKey = this.hash({
      v: PROMPT_VERSION,
      m: this.model,
      kind: 'outfit',
      modelKey,
      garments: garments.map((g) => [g.id, g.color, g.image]).sort(),
    });

    const cachedOutfit = await this.findRender(userId, outfitKey);
    if (cachedOutfit) return { imageUrl: cachedOutfit.imageUrl, cached: true };

    if (this.inFlight.has(userId)) throw new ConflictException(TRY_ON_ERRORS.busy);
    this.inFlight.add(userId);
    try {
      const cachedModel = await this.findRender(userId, modelKey);
      const needed = cachedModel ? 1 : 2;
      if ((await this.usedToday(userId)) + needed > this.dailyLimit) {
        throw new HttpException(TRY_ON_ERRORS.dailyLimit, HttpStatus.TOO_MANY_REQUESTS);
      }

      const modelImage = cachedModel
        ? await this.loadOwnImage(cachedModel.imageUrl)
        : await this.generateModelPhoto(userId, modelKey, config, user.gender ?? null);

      const productImages = await Promise.all(garments.map((g) => this.loadProductImage(g.image)));
      const parts: Part[] = [
        { text: outfitPrompt(garments) },
        { inlineData: modelImage },
        ...productImages.map((image) => ({ inlineData: image })),
      ];
      const outfit = await this.generate(parts);
      const imageUrl = await this.store(userId, TryOnRenderKind.OUTFIT, outfitKey, outfit);
      return { imageUrl, cached: false };
    } finally {
      this.inFlight.delete(userId);
    }
  }

  private avatarConfigOf(raw: unknown): AvatarConfig {
    if (!raw) return DEFAULT_AVATAR_CONFIG;
    const result = validateAvatarConfig(raw);
    return result.ok && result.value ? result.value : DEFAULT_AVATAR_CONFIG;
  }

  private async loadGarments(items: TryOnItemDto[]) {
    const unique = new Map(items.map((item) => [item.productId, item]));
    return Promise.all(
      [...unique.values()].map(async (item) => {
        const product = Types.ObjectId.isValid(item.productId)
          ? await this.productsService.findById(item.productId)
          : null;
        if (!product || !product.isActive || !product.tryOnEnabled || !product.images?.[0]) {
          throw new BadRequestException(TRY_ON_ERRORS.productUnavailable);
        }
        const colors = new Set(product.variants.map((variant) => variant.color));
        const color = item.color && colors.has(item.color) ? item.color : (product.variants[0]?.color ?? null);
        const garment: TryOnGarment & { id: string; image: string } = {
          id: product._id.toString(),
          name: product.name.en || product.name.fr,
          description: product.description?.en || product.description?.fr || '',
          type: TYPE_WORDS[product.type] ?? product.type,
          color,
          image: product.images[0],
        };
        return garment;
      }),
    );
  }

  private async generateModelPhoto(
    userId: string,
    key: string,
    config: AvatarConfig,
    gender: string | null,
  ): Promise<LoadedImage> {
    const image = await this.generate([{ text: modelPhotoPrompt(config, gender) }]);
    await this.store(userId, TryOnRenderKind.MODEL, key, image);
    return image;
  }

  private async generate(parts: Part[]): Promise<LoadedImage> {
    try {
      const response = await this.client!.models.generateContent({
        model: this.model,
        contents: [{ role: 'user', parts }],
        config: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '3:4' } },
      });
      const image = response.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
      if (!image?.data) {
        this.logger.warn(`Try-on model returned no image (finish: ${response.candidates?.[0]?.finishReason ?? 'none'})`);
        throw new BadGatewayException(TRY_ON_ERRORS.noImage);
      }
      return { data: image.data, mimeType: image.mimeType ?? 'image/png' };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      if (error instanceof ApiError && error.status === 429) {
        throw new ServiceUnavailableException(TRY_ON_ERRORS.quota);
      }
      this.logger.error(`Try-on generation failed: ${error instanceof Error ? error.message : String(error)}`);
      throw new BadGatewayException(TRY_ON_ERRORS.failed);
    }
  }

  private async loadProductImage(source: string): Promise<LoadedImage> {
    try {
      return await loadImage(source, this.allowedHosts);
    } catch (error) {
      this.logger.warn(`Try-on product image refused: ${error instanceof Error ? error.message : String(error)}`);
      if (error instanceof ImageSourceError) throw new BadRequestException(TRY_ON_ERRORS.productUnavailable);
      throw new BadGatewayException(TRY_ON_ERRORS.failed);
    }
  }

  /** Our own stored renders: local `/uploads/…` or the configured bucket. */
  private async loadOwnImage(url: string): Promise<LoadedImage> {
    try {
      return await loadImage(url, [...this.allowedHosts, ...this.storageHosts(url)]);
    } catch {
      throw new BadGatewayException(TRY_ON_ERRORS.failed);
    }
  }

  private storageHosts(url: string): string[] {
    try {
      return url.startsWith('/') ? [] : [new URL(url).hostname];
    } catch {
      return [];
    }
  }

  private async store(userId: string, kind: TryOnRenderKind, key: string, image: LoadedImage): Promise<string> {
    const extension = image.mimeType === 'image/jpeg' ? 'jpg' : image.mimeType === 'image/webp' ? 'webp' : 'png';
    const { url } = await this.storage.save(
      Buffer.from(image.data, 'base64'),
      `tryon-${kind}-${randomUUID()}.${extension}`,
      image.mimeType,
    );
    await this.renderModel.updateOne(
      { userId: new Types.ObjectId(userId), key },
      { $set: { kind, imageUrl: url }, $setOnInsert: { userId: new Types.ObjectId(userId), key } },
      { upsert: true },
    );
    return url;
  }

  private findRender(userId: string, key: string) {
    return this.renderModel.findOne({ userId: new Types.ObjectId(userId), key }).lean().exec();
  }

  private usedToday(userId: string): Promise<number> {
    return this.renderModel
      .countDocuments({
        userId: new Types.ObjectId(userId),
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      })
      .exec();
  }

  private hash(value: unknown): string {
    return createHash('sha256').update(JSON.stringify(value)).digest('hex');
  }
}
