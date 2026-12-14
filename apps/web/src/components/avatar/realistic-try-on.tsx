'use client';

import { useEffect, useState } from 'react';
import { Download, ImageOff, RefreshCw, Wand2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  absoluteImageUrl,
  fetchTryOnStatus,
  renderTryOn,
  tryOnErrorKey,
  type TryOnErrorKey,
  type TryOnRenderItem,
  type TryOnStatus,
} from '@/lib/avatar/realistic-try-on';

interface RealisticTryOnProps {
  items: TryOnRenderItem[];
}

type Result = { key: string; imageUrl: string };

/**
 * Photo-real try-on: the server asks an image model to dress a realistic
 * version of the shopper's avatar in the exact products (from their photos).
 * Generation costs money and takes a few seconds, so it only runs on request.
 */
export function RealisticTryOn({ items }: RealisticTryOnProps) {
  const t = useTranslations('fittingRoom.realistic');
  const [status, setStatus] = useState<TryOnStatus | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<TryOnErrorKey | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);

  const key = JSON.stringify(items);
  const current = result?.key === key ? result : null;

  useEffect(() => {
    let cancelled = false;
    fetchTryOnStatus().then(
      (value) => !cancelled && setStatus(value),
      () => !cancelled && setStatus(null),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const generate = async () => {
    if (loading || items.length === 0) return;
    setLoading(true);
    setError(null);
    setImageLoaded(false);
    try {
      const response = await renderTryOn(items);
      setResult({ key, imageUrl: absoluteImageUrl(response.imageUrl) });
      if (!response.cached) {
        setStatus((s) => (s ? { ...s, remainingToday: Math.max(0, s.remainingToday - 1) } : s));
      }
    } catch (err) {
      setError(tryOnErrorKey(err));
    } finally {
      setLoading(false);
    }
  };

  if (status && !status.configured) {
    return (
      <Centered>
        <ImageOff className="h-8 w-8 text-black/40" aria-hidden />
        <p className="max-w-xs text-sm text-black/70">{t('errors.unavailable')}</p>
      </Centered>
    );
  }

  if (loading) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center" role="status" aria-live="polite">
        <div className="relative h-[62%] w-[52%] overflow-hidden rounded-2xl bg-black/[0.06]">
          <div className="tryon-shimmer absolute inset-0" aria-hidden />
        </div>
        <div>
          <p className="text-sm font-medium text-black/80">{t('creating')}</p>
          <p className="mt-0.5 text-xs text-black/55">{t('creatingHint')}</p>
        </div>
      </div>
    );
  }

  if (current) {
    return (
      <>
        {!imageLoaded && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-black/15 border-t-brand-terracotta" aria-hidden />
          </div>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- generated file on the API host */}
        <img
          src={current.imageUrl}
          alt={t('imageAlt')}
          onLoad={() => setImageLoaded(true)}
          onError={() => {
            setResult(null);
            setError('failed');
          }}
          className="absolute inset-0 h-full w-full object-contain transition-opacity duration-500"
          style={{ opacity: imageLoaded ? 1 : 0 }}
        />
        <p className="absolute bottom-3 start-3 end-14 rounded-2xl bg-black/60 px-3 py-1.5 text-[11px] leading-snug text-white/90 backdrop-blur">{t('disclaimer')}</p>
        <div className="absolute bottom-3 end-3 flex gap-2">
          <a
            href={current.imageUrl}
            download="styleform-try-on.png"
            target="_blank"
            rel="noreferrer"
            aria-label={t('download')}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/75"
          >
            <Download className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </>
    );
  }

  return (
    <Centered>
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/[0.07]">
        <Wand2 className="h-6 w-6 text-brand-terracotta" aria-hidden />
      </span>
      <div>
        <p className="font-display text-lg font-semibold text-black/85">{t('title')}</p>
        <p className="mx-auto mt-1 max-w-xs text-sm text-black/60">{t('description')}</p>
      </div>
      {error && (
        <p role="alert" className="max-w-xs rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700">
          {t(`errors.${error}`)}
        </p>
      )}
      <button
        onClick={generate}
        disabled={items.length === 0 || status?.remainingToday === 0}
        className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-black/85 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {error ? <RefreshCw className="h-4 w-4" aria-hidden /> : <Wand2 className="h-4 w-4" aria-hidden />}
        {result && !current ? t('regenerate') : error ? t('retry') : t('generate')}
      </button>
      {status && (
        <p className="text-xs text-black/50">{t('remaining', { count: status.remainingToday, limit: status.dailyLimit })}</p>
      )}
    </Centered>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center">{children}</div>
  );
}
