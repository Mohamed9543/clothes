import { User as UserIcon } from 'lucide-react';
import type { AvatarConfig } from '@libas/shared';
import { cn } from '@/lib/cn';
import { AvatarSvg } from './avatar-svg';

interface UserAvatarProps {
  /** The stylised avatar to show, when the person chose it as their profile picture. */
  avatar?: AvatarConfig | null;
  name?: string;
  className?: string;
}

function initialsOf(name?: string) {
  if (!name) return '';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Round profile picture used wherever a person is shown (navbar, account,
 * reviews, lookbook). Falls back to initials when no avatar is set.
 */
export function UserAvatar({ avatar, name, className }: UserAvatarProps) {
  if (avatar) {
    return (
      <span className={cn('inline-block shrink-0 overflow-hidden rounded-full', className)}>
        <AvatarSvg config={avatar} view="head" title={name} className="h-full w-full" />
      </span>
    );
  }
  const initials = initialsOf(name);
  return (
    <span
      aria-label={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-brand-terracotta/15 font-semibold text-brand-terracotta',
        className,
      )}
    >
      {initials ? <span className="text-[0.8em] leading-none">{initials}</span> : <UserIcon className="h-1/2 w-1/2" aria-hidden />}
    </span>
  );
}

/** The avatar a signed-in user shows as their own profile picture, if any. */
export function profileAvatarOf(user: { avatarConfig?: AvatarConfig | null; useAvatarAsProfilePicture?: boolean } | null | undefined) {
  return user?.useAvatarAsProfilePicture && user.avatarConfig ? user.avatarConfig : null;
}
