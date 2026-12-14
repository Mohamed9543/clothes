'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useAuth } from '@/context/auth-context';
import { apiFetch } from '@/lib/api';
import { AvatarCreator } from '@/components/avatar/avatar-creator';
import { AvatarViewer } from '@/components/avatar/avatar-viewer';
import { AvatarSvg } from '@/components/avatar-studio/avatar-svg';
import { Link } from '@/i18n/navigation';
import { resetMyAvatar, setAvatarAsProfilePicture } from '@/lib/avatar/api';
import { DEFAULT_AVATAR_CONFIG } from '@libas/shared';
import { Check, CircleUserRound, Pencil, Trash2 } from 'lucide-react';
import type { FitPreference, Gender } from '@/types';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;

export default function AvatarPage() {
  const t = useTranslations('avatar');
  const router = useRouter();
  const { user, isLoading: authLoading, refreshUser } = useAuth();

  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [chestCm, setChestCm] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [hipsCm, setHipsCm] = useState('');
  const [legLengthCm, setLegLengthCm] = useState('');
  const [usualSize, setUsualSize] = useState('');
  const [fitPreference, setFitPreference] = useState<FitPreference | ''>('');
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showCreator, setShowCreator] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (user) {
      setHeightCm(user.heightCm ? String(user.heightCm) : '');
      setWeightKg(user.weightKg ? String(user.weightKg) : '');
      setGender(user.gender ?? '');
      setChestCm(user.chestCm ? String(user.chestCm) : '');
      setWaistCm(user.waistCm ? String(user.waistCm) : '');
      setHipsCm(user.hipsCm ? String(user.hipsCm) : '');
      setLegLengthCm(user.legLengthCm ? String(user.legLengthCm) : '');
      setUsualSize(user.usualSize ?? '');
      setFitPreference(user.fitPreference ?? '');
    }
  }, [user]);

  if (!authLoading && !user) {
    return null;
  }

  async function saveMeasurements(event: React.FormEvent) {
    event.preventDefault();
    setIsSaving(true);
    setSaved(false);
    try {
      await apiFetch('/users/me', {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({
          heightCm: heightCm ? Number(heightCm) : undefined,
          weightKg: weightKg ? Number(weightKg) : undefined,
          gender: gender || undefined,
          chestCm: chestCm ? Number(chestCm) : undefined,
          waistCm: waistCm ? Number(waistCm) : undefined,
          hipsCm: hipsCm ? Number(hipsCm) : undefined,
          legLengthCm: legLengthCm ? Number(legLengthCm) : undefined,
          usualSize: usualSize || undefined,
          fitPreference: fitPreference || undefined,
        }),
      });
      await refreshUser();
      setSaved(true);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleClearBodyProfile() {
    if (!window.confirm(t('confirmDeleteBodyProfile'))) return;
    await apiFetch('/users/me/body-profile', { method: 'DELETE', auth: true });
    setChestCm('');
    setWaistCm('');
    setHipsCm('');
    setLegLengthCm('');
    setUsualSize('');
    setFitPreference('');
    await refreshUser();
  }

  async function handleDeleteAvatar() {
    if (!window.confirm(t('confirmDeleteAvatar'))) return;
    await apiFetch('/users/me', {
      method: 'PATCH',
      auth: true,
      body: JSON.stringify({ avatarUrl: null }),
    });
    await refreshUser();
  }

  async function handleResetStyledAvatar() {
    if (!window.confirm(t('resetStyledAvatarConfirm'))) return;
    setAvatarBusy(true);
    try {
      await resetMyAvatar();
      await refreshUser();
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleToggleProfilePicture() {
    if (!user?.avatarConfig) return;
    setAvatarBusy(true);
    try {
      await setAvatarAsProfilePicture(!user.useAvatarAsProfilePicture);
      await refreshUser();
    } finally {
      setAvatarBusy(false);
    }
  }

  const styledAvatar = user?.avatarConfig ?? null;

  if (showCreator) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <AvatarCreator
          onClose={() => setShowCreator(false)}
          onSaved={async () => {
            await refreshUser();
            setShowCreator(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-semibold">{t('studioTitle')}</h1>
      <p className="mb-6 text-sm text-muted">{t('studioIntro')}</p>

      <section className="mb-8 overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="grid sm:grid-cols-[220px_1fr]">
          <div className="relative h-72 sm:h-auto sm:min-h-[300px]" style={{ backgroundColor: (styledAvatar ?? DEFAULT_AVATAR_CONFIG).background }}>
            <AvatarSvg
              config={styledAvatar ?? DEFAULT_AVATAR_CONFIG}
              view="full"
              withBackground={false}
              title={t('studioTitle')}
              className={`absolute inset-0 h-full w-full p-3 ${styledAvatar ? '' : 'opacity-60 grayscale'}`}
            />
          </div>
          <div className="flex flex-col justify-center gap-4 p-5 sm:p-6">
            {styledAvatar ? (
              <p className="flex items-center gap-2 text-sm text-muted">
                {user?.useAvatarAsProfilePicture ? (
                  <>
                    <Check className="h-4 w-4 text-brand-terracotta" aria-hidden />
                    {t('profilePictureOn')}
                  </>
                ) : (
                  t('profilePictureOff')
                )}
              </p>
            ) : (
              <p className="text-sm text-muted">{t('noStyledAvatar')}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Link
                href="/avatar/studio"
                className="inline-flex items-center gap-2 rounded-full bg-brand-terracotta px-5 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                <Pencil className="h-4 w-4" aria-hidden />
                {styledAvatar ? t('editAvatar') : t('createStyledAvatar')}
              </Link>
              {styledAvatar && (
                <button
                  onClick={() => void handleToggleProfilePicture()}
                  disabled={avatarBusy}
                  aria-pressed={Boolean(user?.useAvatarAsProfilePicture)}
                  className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:border-brand-gold disabled:opacity-50"
                >
                  <CircleUserRound className="h-4 w-4" aria-hidden />
                  {user?.useAvatarAsProfilePicture ? t('stopProfilePicture') : t('useAsProfilePicture')}
                </button>
              )}
              {styledAvatar && (
                <button
                  onClick={() => void handleResetStyledAvatar()}
                  disabled={avatarBusy}
                  className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm text-brand-terracotta hover:border-brand-terracotta disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  {t('resetStyledAvatar')}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mb-8 rounded-xl border border-border bg-surface p-4">
        <h2 className="mb-1 font-medium">{t('measurements')}</h2>
        <p className="mb-4 text-sm text-muted">{t('measurementsHint')}</p>
        <form onSubmit={saveMeasurements} className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-sm">{t('height')}</label>
            <input
              type="number"
              min={50}
              max={250}
              value={heightCm}
              onChange={(event) => setHeightCm(event.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">{t('weight')}</label>
            <input
              type="number"
              min={20}
              max={300}
              value={weightKg}
              onChange={(event) => setWeightKg(event.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">{t('gender')}</label>
            <select
              value={gender}
              onChange={(event) => setGender(event.target.value as Gender)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">-</option>
              <option value="male">{t('genderMale')}</option>
              <option value="female">{t('genderFemale')}</option>
              <option value="other">{t('genderOther')}</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm">{t('chest')}</label>
            <input
              type="number"
              min={40}
              max={200}
              value={chestCm}
              onChange={(event) => setChestCm(event.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">{t('waist')}</label>
            <input
              type="number"
              min={40}
              max={200}
              value={waistCm}
              onChange={(event) => setWaistCm(event.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">{t('hips')}</label>
            <input
              type="number"
              min={40}
              max={200}
              value={hipsCm}
              onChange={(event) => setHipsCm(event.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">{t('legLength')}</label>
            <input
              type="number"
              min={40}
              max={140}
              value={legLengthCm}
              onChange={(event) => setLegLengthCm(event.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm">{t('usualSize')}</label>
            <select
              value={usualSize}
              onChange={(event) => setUsualSize(event.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">-</option>
              {SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm">{t('fitPreference')}</label>
            <select
              value={fitPreference}
              onChange={(event) => setFitPreference(event.target.value as FitPreference)}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">-</option>
              <option value="slim">{t('fitSlim')}</option>
              <option value="regular">{t('fitRegular')}</option>
              <option value="oversized">{t('fitOversized')}</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-full bg-brand-terracotta px-6 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {t('save')}
            </button>
            <button
              type="button"
              onClick={handleClearBodyProfile}
              className="ms-3 rounded-full border border-border px-6 py-2 text-sm text-brand-terracotta hover:border-brand-terracotta"
            >
              {t('deleteBodyProfile')}
            </button>
            {saved && <span className="ms-3 text-sm text-green-700">{t('saved')}</span>}
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-border bg-surface p-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-medium">{t('tryOnTitle')}</h2>
            <p className="text-xs text-muted">{t('tryOnIntro')}</p>
          </div>
          <div className="flex gap-2">
            {user?.avatarUrl && (
              <button
                onClick={handleDeleteAvatar}
                className="rounded-full border border-border px-4 py-2 text-sm text-brand-terracotta hover:border-brand-terracotta"
              >
                {t('deleteAvatar')}
              </button>
            )}
            <button
              onClick={() => setShowCreator(true)}
              className="rounded-full border border-border px-4 py-2 text-sm hover:border-brand-gold"
            >
              {t('createAvatar')}
            </button>
          </div>
        </div>

        {user?.avatarUrl && user.avatarDisabled && (
          <p className="mb-4 text-sm text-brand-terracotta">{t('avatarDisabledMessage')}</p>
        )}

        {user?.avatarUrl ? (
          <AvatarViewer
            avatarUrl={user.avatarUrl}
            heightCm={user.heightCm}
            weightKg={user.weightKg}
            className="h-[420px] w-full overflow-hidden rounded-xl bg-background"
          />
        ) : (
          <p className="text-sm text-muted">{t('noAvatarYet')}</p>
        )}
      </section>
    </div>
  );
}
