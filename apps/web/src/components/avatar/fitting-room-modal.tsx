'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { Box, Camera, Pencil, Sparkles, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { DEFAULT_AVATAR_CONFIG } from '@libas/shared';
import { useAuth } from '@/context/auth-context';
import { useFittingRoom } from '@/context/fitting-room-context';
import { AvatarSvg } from '@/components/avatar-studio/avatar-svg';
import { AddOutfitToCartButton } from '@/components/add-outfit-to-cart-button';
import { Link } from '@/i18n/navigation';
import { garmentForProduct, outfitFromAvatar, tryOnOutfit, type GarmentSpec } from '@/lib/avatar/try-on';
import { GltfErrorBoundary } from '@/components/avatar/gltf-error-boundary';
import { RealisticTryOn } from '@/components/avatar/realistic-try-on';
import type { Framing } from '@/components/avatar-3d/avatar-3d-viewer';
import { colorNameToHex } from '@/lib/colors';
import { GARMENT_SLOTS } from '@/lib/garment-slots';
import { cn } from '@/lib/cn';

// three.js is only downloaded when the fitting room actually opens.
const Avatar3DViewer = dynamic(() => import('@/components/avatar-3d/avatar-3d-viewer'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-black/15 border-t-brand-terracotta" aria-hidden />
    </div>
  ),
});

/**
 * Virtual fitting room: the products the shopper picked, drawn on their own
 * 2D avatar (face, hair and body untouched — only the clothes change).
 */
export function FittingRoomModal() {
  const t = useTranslations('fittingRoom');
  const { user } = useAuth();
  const { items, isOpen, close, removeSlot, setColor } = useFittingRoom();
  const [framing, setFraming] = useState<Framing>('full');
  const [showOriginal, setShowOriginal] = useState(false);
  const [view, setView] = useState<'3d' | 'photo'>('3d');
  const dialogRef = useRef<HTMLDivElement>(null);

  const occupiedSlots = GARMENT_SLOTS.filter((slot) => items[slot]);
  // A dress fills two slots with the same item: list and draw it once.
  const pieces = occupiedSlots
    .filter((slot, index) => occupiedSlots.findIndex((s) => items[s]!.productId === items[slot]!.productId) === index)
    .map((slot) => ({ slot, item: items[slot]! }));
  const uniqueProductIds = pieces.map(({ item }) => item.productId);
  const renderItems = pieces.map(({ item }) => ({ productId: item.productId, color: item.selectedColor ?? undefined }));

  const hasOwnAvatar = Boolean(user?.avatarConfig);
  const baseAvatar = user?.avatarConfig ?? DEFAULT_AVATAR_CONFIG;
  const specs = useMemo(
    () => new Map(pieces.map(({ item }) => [item.productId, garmentForProduct(item.source, item.selectedColor)])),
    // pieces is derived from items on every render; items is the real input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items],
  );
  const ownOutfit = useMemo(() => outfitFromAvatar(baseAvatar), [baseAvatar]);
  const outfit = useMemo(
    () => (showOriginal ? ownOutfit : tryOnOutfit(ownOutfit, [...specs.values()].filter((s): s is GarmentSpec => Boolean(s)))),
    [ownOutfit, specs, showOriginal],
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [isOpen, close]);

  if (!isOpen || !user) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fitting-room-title"
        tabIndex={-1}
        className="studio-rise relative flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-surface outline-none sm:rounded-3xl"
      >
        <header className="flex items-start justify-between gap-4 px-5 pb-3 pt-5 sm:px-6">
          <div>
            <h2 id="fitting-room-title" className="font-display text-xl font-semibold">
              {t('title')}
            </h2>
            <p className="mt-0.5 text-sm text-muted">{t('subtitle')}</p>
          </div>
          <button onClick={close} aria-label={t('close')} className="studio-icon-btn shrink-0">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)] flex-1 gap-4 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          {/* ---- avatar stage ---- */}
          <div className="flex min-w-0 flex-col gap-2">
          <div role="tablist" aria-label={t('viewLabel')} className="flex rounded-full bg-black/[0.06] p-1 text-sm font-medium dark:bg-white/10">
            {(
              [
                ['3d', t('view3d'), Box],
                ['photo', t('viewPhoto'), Camera],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                role="tab"
                aria-selected={view === value}
                onClick={() => setView(value)}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2 transition-colors',
                  view === value ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
          <div
            className="relative h-[56dvh] min-h-[360px] overflow-hidden rounded-2xl md:h-[540px]"
            style={{ backgroundColor: view === 'photo' ? '#E7E6E3' : baseAvatar.background }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(255,255,255,0.55),transparent_65%)]"
            />
            {view === 'photo' ? (
              <RealisticTryOn items={renderItems} />
            ) : (
            <>
            <GltfErrorBoundary
              fallback={
                <AvatarSvg config={baseAvatar} view={framing} withBackground={false} className="absolute inset-0 h-full w-full p-4" />
              }
            >
              <Avatar3DViewer config={baseAvatar} outfit={outfit} framing={framing} className="absolute inset-0" />
            </GltfErrorBoundary>

            {/* framing */}
            <div
              role="radiogroup"
              aria-label={t('framing')}
              className="absolute start-3 top-3 flex rounded-full bg-black/55 p-1 text-xs font-medium text-white backdrop-blur"
            >
              {(['full', 'bust'] as const).map((value) => (
                <button
                  key={value}
                  role="radio"
                  aria-checked={framing === value}
                  onClick={() => setFraming(value)}
                  className={cn(
                    'rounded-full px-3 py-1.5 transition-colors',
                    framing === value ? 'bg-white text-black' : 'text-white/80 hover:text-white',
                  )}
                >
                  {value === 'full' ? t('fullBody') : t('portrait')}
                </button>
              ))}
            </div>

            {/* before / after toggle */}
            {pieces.length > 0 && (
              <button
                aria-pressed={showOriginal}
                onClick={() => setShowOriginal((v) => !v)}
                className="absolute bottom-3 start-3 flex items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-xs font-medium text-white backdrop-blur hover:bg-black/80"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                {showOriginal ? t('before') : t('after')}
                <span className="text-white/60">· {t('compare')}</span>
              </button>
            )}
            </>
            )}
          </div>
          </div>

          {/* ---- pieces ---- */}
          <div className="flex min-w-0 flex-col gap-3">
            {!hasOwnAvatar && (
              <div className="rounded-2xl border border-brand-terracotta/40 bg-brand-terracotta/10 p-3 text-sm">
                <p>{t('createHint')}</p>
                <Link
                  href="/avatar/studio"
                  onClick={close}
                  className="mt-2 inline-flex items-center gap-1.5 font-medium text-brand-terracotta underline-offset-4 hover:underline"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  {t('createAvatar')}
                </Link>
              </div>
            )}

            {pieces.length === 0 && <p className="text-sm text-muted">{t('empty')}</p>}

            <ul className="space-y-2">
              {pieces.map(({ slot, item }) => (
                <li key={item.productId} className="flex gap-3 rounded-2xl border border-border p-2.5">
                  {item.image && (
                    <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-background">
                      <Image src={item.image} alt="" fill className="object-cover" sizes="64px" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <button
                        onClick={() => removeSlot(slot)}
                        className="shrink-0 text-xs text-brand-terracotta underline-offset-4 hover:underline"
                      >
                        {t('remove')}
                      </button>
                    </div>
                    {!specs.get(item.productId) && <p className="mt-0.5 text-xs text-muted">{t('notShown')}</p>}
                    {item.availableColors.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={t('colorLabel')}>
                        {item.availableColors.map((color) => (
                          <button
                            key={color}
                            role="radio"
                            aria-checked={item.selectedColor === color}
                            aria-label={color}
                            title={color}
                            onClick={() => {
                              setShowOriginal(false);
                              setColor(slot, color);
                            }}
                            className={cn(
                              'h-7 w-7 rounded-full border border-black/10 ring-offset-2 ring-offset-surface transition-shadow',
                              item.selectedColor === color ? 'ring-2 ring-brand-terracotta' : 'hover:ring-2 hover:ring-border',
                            )}
                            style={{ backgroundColor: colorNameToHex(color) }}
                          />
                        ))}
                        <span className="ms-1 text-xs text-muted">{item.selectedColor}</span>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
              {uniqueProductIds.length > 0 && <AddOutfitToCartButton productIds={uniqueProductIds} />}
              {hasOwnAvatar && (
                <Link
                  href="/avatar/studio"
                  onClick={close}
                  className="inline-flex items-center gap-1.5 text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  {t('editAvatar')}
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
