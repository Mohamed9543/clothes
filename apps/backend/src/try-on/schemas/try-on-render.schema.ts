import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export enum TryOnRenderKind {
  /** Photo-real portrait of the user's avatar, the base every outfit is drawn on. */
  MODEL = 'model',
  /** The model photo wearing a set of products. */
  OUTFIT = 'outfit',
}

/**
 * One generated image. `key` is a hash of everything that shaped it (avatar,
 * products, colours, model), so asking for the same thing again is served from
 * here instead of paying for a new generation.
 */
@Schema({ timestamps: { createdAt: true, updatedAt: false }, collection: 'try_on_renders' })
export class TryOnRender {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: String, enum: TryOnRenderKind, required: true })
  kind: TryOnRenderKind;

  @Prop({ required: true })
  key: string;

  @Prop({ required: true })
  imageUrl: string;

  createdAt: Date;
}

export type TryOnRenderDocument = HydratedDocument<TryOnRender>;
export const TryOnRenderSchema = SchemaFactory.createForClass(TryOnRender);
TryOnRenderSchema.index({ userId: 1, key: 1 }, { unique: true });
TryOnRenderSchema.index({ userId: 1, createdAt: -1 });
