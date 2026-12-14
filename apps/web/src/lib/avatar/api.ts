import type { AvatarConfig } from '@libas/shared';
import { apiFetch } from '@/lib/api';

export interface SavedAvatar {
  config: AvatarConfig;
  /** True when the user has never saved an avatar (config is the default one). */
  isDefault: boolean;
  useAsProfilePicture: boolean;
  updatedAt: string | null;
}

export function fetchMyAvatar(): Promise<SavedAvatar> {
  return apiFetch<SavedAvatar>('/users/me/avatar', { auth: true });
}

export function saveMyAvatar(config: AvatarConfig, useAsProfilePicture?: boolean): Promise<SavedAvatar> {
  return apiFetch<SavedAvatar>('/users/me/avatar', {
    method: 'PUT',
    auth: true,
    body: JSON.stringify({ config, useAsProfilePicture }),
  });
}

export function resetMyAvatar(): Promise<SavedAvatar> {
  return apiFetch<SavedAvatar>('/users/me/avatar', { method: 'DELETE', auth: true });
}

export function setAvatarAsProfilePicture(enabled: boolean): Promise<SavedAvatar> {
  return apiFetch<SavedAvatar>('/users/me/avatar/profile-picture', {
    method: 'PATCH',
    auth: true,
    body: JSON.stringify({ enabled }),
  });
}
