import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class TryOnItemDto {
  @IsMongoId()
  productId: string;

  /** Variant colour name as stored on the product (e.g. "Noir"). */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  color?: string;
}

export class RenderTryOnDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => TryOnItemDto)
  items: TryOnItemDto[];
}
