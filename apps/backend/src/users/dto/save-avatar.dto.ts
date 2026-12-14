import { IsBoolean, IsObject, IsOptional } from 'class-validator';

export class SaveAvatarDto {
  // Deep-validated in UsersService with validateAvatarConfig() from
  // @libas/shared, which owns the option lists and slider ranges.
  @IsObject()
  config: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  useAsProfilePicture?: boolean;
}

export class SetAvatarProfilePictureDto {
  @IsBoolean()
  enabled: boolean;
}
