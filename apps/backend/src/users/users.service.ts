import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DEFAULT_AVATAR_CONFIG, validateAvatarConfig, type AvatarConfig } from '@libas/shared';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { User, UserDocument } from './schemas/user.schema';

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  googleId?: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  create(input: CreateUserInput): Promise<UserDocument> {
    return this.userModel.create({
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      googleId: input.googleId ?? null,
    });
  }

  async setGoogleId(userId: string, googleId: string): Promise<void> {
    await this.userModel.updateOne({ _id: userId }, { googleId }).exec();
  }

  async setResetCode(userId: string, resetCodeHash: string, expiresAt: Date): Promise<void> {
    await this.userModel
      .updateOne(
        { _id: userId },
        { resetCodeHash, resetCodeExpiresAt: expiresAt, resetCodeAttempts: 0 },
      )
      .exec();
  }

  async incrementResetAttempts(userId: string): Promise<void> {
    await this.userModel.updateOne({ _id: userId }, { $inc: { resetCodeAttempts: 1 } }).exec();
  }

  async clearResetCode(userId: string): Promise<void> {
    await this.userModel
      .updateOne(
        { _id: userId },
        { resetCodeHash: null, resetCodeExpiresAt: null, resetCodeAttempts: 0 },
      )
      .exec();
  }

  // Sets a new password and revokes existing sessions and any pending reset code.
  async resetPassword(userId: string, passwordHash: string): Promise<void> {
    await this.userModel
      .updateOne(
        { _id: userId },
        {
          passwordHash,
          refreshTokenHash: null,
          resetCodeHash: null,
          resetCodeExpiresAt: null,
          resetCodeAttempts: 0,
        },
      )
      .exec();
  }

  async updateRefreshTokenHash(userId: string, refreshTokenHash: string | null): Promise<void> {
    await this.userModel.updateOne({ _id: userId }, { refreshTokenHash }).exec();
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<UserDocument> {
    const update: UpdateProfileDto & { avatarDisabled?: boolean } = { ...dto };

    if (dto.avatarUrl) {
      const current = await this.userModel.findById(userId).select('avatarUrl').exec();
      if (current && current.avatarUrl !== dto.avatarUrl) {
        update.avatarDisabled = false;
      }
    }

    const user = await this.userModel.findByIdAndUpdate(userId, update, { new: true }).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async saveAvatarConfig(
    userId: string,
    rawConfig: unknown,
    useAsProfilePicture?: boolean,
  ): Promise<UserDocument> {
    const validation = validateAvatarConfig(rawConfig);
    if (!validation.ok || !validation.value) {
      throw new BadRequestException(validation.errors);
    }
    const update: Partial<User> = {
      avatarConfig: validation.value,
      avatarConfigUpdatedAt: new Date(),
    };
    if (useAsProfilePicture !== undefined) {
      update.useAvatarAsProfilePicture = useAsProfilePicture;
    }
    // Single document per user: the avatar is a field on the user, so saving
    // again updates in place and can never create duplicates.
    const user = await this.userModel.findByIdAndUpdate(userId, update, { new: true }).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async resetAvatarConfig(userId: string): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        { avatarConfig: null, avatarConfigUpdatedAt: null, useAvatarAsProfilePicture: false },
        { new: true },
      )
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async setAvatarAsProfilePicture(userId: string, enabled: boolean): Promise<UserDocument> {
    const current = await this.userModel.findById(userId).select('avatarConfig').exec();
    if (!current) {
      throw new NotFoundException('User not found');
    }
    if (enabled && !current.avatarConfig) {
      throw new BadRequestException('Save an avatar before using it as your profile picture');
    }
    const user = await this.userModel
      .findByIdAndUpdate(userId, { useAvatarAsProfilePicture: enabled }, { new: true })
      .exec();
    return user as UserDocument;
  }

  async clearBodyProfile(userId: string): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        {
          chestCm: null,
          waistCm: null,
          hipsCm: null,
          legLengthCm: null,
          usualSize: null,
          fitPreference: null,
        },
        { new: true },
      )
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async awardPoints(userId: string, points: number): Promise<void> {
    if (points <= 0) return;
    await this.userModel.updateOne({ _id: userId }, { $inc: { loyaltyPoints: points } }).exec();
  }

  async redeemPoints(userId: string, points: number): Promise<void> {
    if (points <= 0) return;
    const result = await this.userModel
      .updateOne({ _id: userId, loyaltyPoints: { $gte: points } }, { $inc: { loyaltyPoints: -points } })
      .exec();
    if (result.matchedCount === 0) {
      throw new BadRequestException('Not enough loyalty points');
    }
  }

  findAllAdmin(): Promise<UserDocument[]> {
    return this.userModel
      .find()
      .select('-passwordHash -refreshTokenHash')
      .sort({ createdAt: -1 })
      .exec();
  }

  findAllWithAvatars(): Promise<UserDocument[]> {
    return this.userModel
      .find({ avatarUrl: { $ne: null } })
      .select('firstName lastName email avatarUrl avatarDisabled')
      .sort({ updatedAt: -1 })
      .exec();
  }

  async setAvatarDisabled(id: string, disabled: boolean): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(id, { avatarDisabled: disabled }, { new: true })
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async setBlocked(id: string, isBlocked: boolean, adminUserId: string): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(
        id,
        { isBlocked, ...(isBlocked ? { refreshTokenHash: null } : {}) },
        { new: true },
      )
      .exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    await this.auditLogsService.log({
      adminUserId,
      action: isBlocked ? 'user_blocked' : 'user_unblocked',
      targetType: 'user',
      targetId: id,
    });
    return user;
  }

  async updateAdmin(
    id: string,
    dto: { firstName?: string; lastName?: string },
    adminUserId: string,
  ): Promise<UserDocument> {
    const user = await this.userModel.findByIdAndUpdate(id, dto, { new: true }).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    await this.auditLogsService.log({
      adminUserId,
      action: 'user_updated',
      targetType: 'user',
      targetId: id,
      details: Object.keys(dto).join(', '),
    });
    return user;
  }

  async remove(id: string, adminUserId: string): Promise<void> {
    const result = await this.userModel.findByIdAndDelete(id).exec();
    if (!result) {
      throw new NotFoundException('User not found');
    }
    await this.auditLogsService.log({
      adminUserId,
      action: 'user_deleted',
      targetType: 'user',
      targetId: id,
      details: result.email,
    });
  }

  static avatarView(user: UserDocument): {
    config: AvatarConfig;
    isDefault: boolean;
    useAsProfilePicture: boolean;
    updatedAt: Date | null;
  } {
    const stored = user.avatarConfig ? validateAvatarConfig(user.avatarConfig) : null;
    return {
      config: stored?.value ?? DEFAULT_AVATAR_CONFIG,
      isDefault: !stored?.value,
      useAsProfilePicture: Boolean(stored?.value) && user.useAvatarAsProfilePicture,
      updatedAt: user.avatarConfigUpdatedAt ?? null,
    };
  }

  /** The avatar to show next to this user's name for other people, if any. */
  static publicAvatar(user: Pick<User, 'avatarConfig' | 'useAvatarAsProfilePicture'> | null | undefined) {
    if (!user?.avatarConfig || !user.useAvatarAsProfilePicture) return null;
    return validateAvatarConfig(user.avatarConfig).value ?? null;
  }
}
