import { DEFAULT_AVATAR_CONFIG, validateAvatarConfig } from '@libas/shared';
import { UsersService } from './users.service';
import type { UserDocument } from './schemas/user.schema';

describe('validateAvatarConfig', () => {
  it('accepts a full valid config and normalises colours', () => {
    const result = validateAvatarConfig({ ...DEFAULT_AVATAR_CONFIG, hairColor: '#a23a1e', accessories: ['glasses', 'watch'] });
    expect(result.ok).toBe(true);
    expect(result.value?.hairColor).toBe('#A23A1E');
    expect(result.value?.accessories).toEqual(['glasses', 'watch']);
  });

  it('fills missing fields with defaults and drops unknown keys', () => {
    const result = validateAvatarConfig({ hairStyle: 'afro', injected: '$where' });
    expect(result.ok).toBe(true);
    expect(result.value?.hairStyle).toBe('afro');
    expect(result.value?.skinTone).toBe(DEFAULT_AVATAR_CONFIG.skinTone);
    expect(result.value).not.toHaveProperty('injected');
  });

  it.each([
    [{ hairStyle: 'spiky' }, 'hairStyle'],
    [{ eyeSize: 9 }, 'eyeSize'],
    [{ eyeSize: '1' }, 'eyeSize'],
    [{ skinTone: 'red' }, 'skinTone'],
    [{ skinTone: '#fff' }, 'skinTone'],
    [{ accessories: ['laser'] }, 'accessories'],
    [{ accessories: 'glasses' }, 'accessories'],
  ])('rejects %j', (input, field) => {
    const result = validateAvatarConfig(input);
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain(field);
  });

  it('rejects two accessories worn on the same slot', () => {
    expect(validateAvatarConfig({ accessories: ['hat', 'cap'] }).ok).toBe(false);
    expect(validateAvatarConfig({ accessories: ['glasses', 'sunglasses'] }).ok).toBe(false);
    expect(validateAvatarConfig({ accessories: ['glasses', 'hat', 'earrings'] }).ok).toBe(true);
  });

  it('rejects non-objects', () => {
    expect(validateAvatarConfig(null).ok).toBe(false);
    expect(validateAvatarConfig([]).ok).toBe(false);
    expect(validateAvatarConfig('afro').ok).toBe(false);
  });
});

describe('UsersService avatar views', () => {
  const stored = { ...DEFAULT_AVATAR_CONFIG, hairStyle: 'bun' as const };

  it('returns the default avatar for users who never saved one', () => {
    const view = UsersService.avatarView({
      avatarConfig: null,
      useAvatarAsProfilePicture: true,
      avatarConfigUpdatedAt: null,
    } as unknown as UserDocument);
    expect(view.isDefault).toBe(true);
    expect(view.config).toEqual(DEFAULT_AVATAR_CONFIG);
    expect(view.useAsProfilePicture).toBe(false);
  });

  it('returns the saved avatar', () => {
    const view = UsersService.avatarView({
      avatarConfig: stored,
      useAvatarAsProfilePicture: true,
      avatarConfigUpdatedAt: new Date('2026-01-01'),
    } as unknown as UserDocument);
    expect(view.isDefault).toBe(false);
    expect(view.config.hairStyle).toBe('bun');
    expect(view.useAsProfilePicture).toBe(true);
  });

  it('only exposes an avatar publicly when it is the profile picture', () => {
    expect(UsersService.publicAvatar({ avatarConfig: stored, useAvatarAsProfilePicture: false })).toBeNull();
    expect(UsersService.publicAvatar({ avatarConfig: null, useAvatarAsProfilePicture: true })).toBeNull();
    expect(UsersService.publicAvatar({ avatarConfig: stored, useAvatarAsProfilePicture: true })?.hairStyle).toBe('bun');
    expect(UsersService.publicAvatar(null)).toBeNull();
  });
});
