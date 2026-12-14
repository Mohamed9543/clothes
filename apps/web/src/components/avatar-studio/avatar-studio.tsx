'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Brush,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Download,
  Eye,
  Glasses,
  LayoutTemplate,
  LoaderCircle,
  PersonStanding,
  Pipette,
  Redo2,
  RotateCcw,
  ScanFace,
  Scissors,
  Shirt,
  Shuffle,
  Smile,
  Undo2,
  X,
} from 'lucide-react';
import {
  AVATAR_SLIDER_RANGES,
  DEFAULT_AVATAR_CONFIG,
  type AvatarAccessory,
  type AvatarColorKey,
  type AvatarConfig,
  type AvatarEnumKey,
  type AvatarSliderKey,
} from '@libas/shared';
import { useRouter } from '@/i18n/navigation';
import { useAuth } from '@/context/auth-context';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { fetchMyAvatar, saveMyAvatar, setAvatarAsProfilePicture, type SavedAvatar } from '@/lib/avatar/api';
import { downloadBlob, svgToPngBlob } from '@/lib/avatar/export';
import { AVATAR_STARTER_LOOKS, AVATAR_TEMPLATES, randomAvatar, toggleAccessory, type AvatarTemplateId } from '@/lib/avatar/presets';
import { AvatarSvg, type AvatarView } from './avatar-svg';
import {
  ACCESSORY_OPTIONS,
  ACCESSORY_VIEWS,
  OUTFIT_PRESETS,
  STUDIO_CATEGORIES,
  optionsFor,
  type CategoryId,
  type StudioSection,
} from './studio-config';
import { useAvatarHistory } from './use-avatar-history';

const CATEGORY_ICONS: Record<CategoryId, typeof Shirt> = {
  body: PersonStanding,
  face: ScanFace,
  hair: Scissors,
  eyes: Eye,
  noseMouth: Smile,
  facialHair: Brush,
  clothing: Shirt,
  accessories: Glasses,
};

const PREVIEW_VIEWS: AvatarView[] = ['full', 'bust', 'head'];

function sameConfig(a: AvatarConfig, b: AvatarConfig) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ---------------------------------------------------------------------------

export function AvatarStudio() {
  const t = useTranslations('avatarStudio');
  const router = useRouter();
  const { user, isLoading: authLoading, refreshUser } = useAuth();

  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [saved, setSaved] = useState<SavedAvatar | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [startConfig, setStartConfig] = useState<AvatarConfig>(DEFAULT_AVATAR_CONFIG);
  const [category, setCategory] = useState<CategoryId>('body');
  const [view, setView] = useState<AvatarView>('full');
  const [pulse, setPulse] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const history = useAvatarHistory(DEFAULT_AVATAR_CONFIG);
  const { config, set, undo, redo, reset, canUndo, canRedo } = history;

  // ---- load ---------------------------------------------------------------
  const applyLoaded = useCallback(
    (result: SavedAvatar) => {
      setSaved(result);
      reset(result.config);
      setStartConfig(result.config);
      setShowTemplates(result.isDefault);
      setStatus('ready');
    },
    [reset],
  );

  const retry = () => {
    setStatus('loading');
    fetchMyAvatar().then(applyLoaded, () => setStatus('error'));
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push('/login');
      return;
    }
    fetchMyAvatar().then(applyLoaded, () => setStatus('error'));
    // Reload only when the signed-in account changes, not on every user refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user?.id]);

  const isDirty = useMemo(
    () => status === 'ready' && saved !== null && (saved.isDefault || !sameConfig(config, saved.config)),
    [config, saved, status],
  );

  // ---- unsaved-changes guard ---------------------------------------------
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    // In-app links: intercept before Next's router handles the click.
    const onClickCapture = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement | null)?.closest?.('a[href]');
      if (!anchor || anchor.getAttribute('target') === '_blank') return;
      if (!window.confirm(t('unsavedConfirm'))) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClickCapture, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClickCapture, true);
    };
  }, [isDirty, t]);

  // ---- keyboard shortcuts ------------------------------------------------
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) && (target as HTMLInputElement).type !== 'range') return;
      const key = event.key.toLowerCase();
      if (!(event.ctrlKey || event.metaKey) || (key !== 'z' && key !== 'y')) return;
      event.preventDefault();
      if (key === 'y' || event.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(timer);
  }, [notice]);

  // ---- editing -----------------------------------------------------------
  const update = useCallback(
    (patch: Partial<AvatarConfig>, options: { merge?: string; animate?: boolean } = {}) => {
      const next = { ...config, ...patch };
      // A dress or gown replaces the bottom; picking a bottom swaps the dress for a top.
      if (patch.bottom && (config.top === 'dress' || config.top === 'gown')) next.top = 'tshirt';
      set(next, options.merge);
      if (options.animate !== false) setPulse((value) => value + 1);
    },
    [config, set],
  );

  const selectCategory = (id: CategoryId) => {
    setCategory(id);
    setView(STUDIO_CATEGORIES.find((c) => c.id === id)?.focus ?? 'full');
  };

  const activeCategory = STUDIO_CATEGORIES.find((c) => c.id === category) ?? STUDIO_CATEGORIES[0];

  function resetCategory() {
    const patch: Partial<AvatarConfig> = {};
    for (const field of activeCategory.fields) {
      (patch as Record<string, unknown>)[field] = startConfig[field];
    }
    update(patch);
  }

  function resetAvatar() {
    if (!window.confirm(t('resetAvatarConfirm'))) return;
    update({ ...DEFAULT_AVATAR_CONFIG });
  }

  function applyTemplate(next: AvatarConfig) {
    if (saved?.isDefault && !canUndo) {
      reset(next);
    } else {
      set(next);
    }
    setStartConfig(next);
    setShowTemplates(false);
    setPulse((value) => value + 1);
  }

  // ---- persistence -------------------------------------------------------
  async function persist(useAsProfilePicture?: boolean) {
    setIsSaving(true);
    try {
      const result = await saveMyAvatar(config, useAsProfilePicture);
      setSaved(result);
      setStartConfig(result.config);
      await refreshUser();
      setNotice({ tone: 'success', text: useAsProfilePicture ? t('profilePictureSet') : t('saved') });
      return true;
    } catch (error) {
      setNotice({ tone: 'error', text: error instanceof ApiError ? error.message : t('saveError') });
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleProfilePicture() {
    if (!saved) return;
    if (saved.useAsProfilePicture && !isDirty) {
      setIsSaving(true);
      try {
        const result = await setAvatarAsProfilePicture(false);
        setSaved(result);
        await refreshUser();
        setNotice({ tone: 'success', text: t('profilePictureRemoved') });
      } catch {
        setNotice({ tone: 'error', text: t('saveError') });
      } finally {
        setIsSaving(false);
      }
      return;
    }
    await persist(true);
  }

  function cancel() {
    if (isDirty && !window.confirm(t('unsavedConfirm'))) return;
    if (saved) reset(saved.config);
    router.push('/avatar');
  }

  async function downloadPng() {
    if (!svgRef.current) return;
    setIsExporting(true);
    try {
      const blob = await svgToPngBlob(svgRef.current, view === 'full' ? 900 : 1024, config.background);
      downloadBlob(blob, 'styleform-avatar.png');
    } catch {
      setNotice({ tone: 'error', text: t('downloadError') });
    } finally {
      setIsExporting(false);
    }
  }

  // ---- render ------------------------------------------------------------
  if (status === 'loading' || authLoading) {
    return (
      <div className="flex h-[calc(100dvh-65px)] flex-col items-center justify-center gap-3 text-muted" role="status">
        <LoaderCircle className="h-7 w-7 animate-spin" aria-hidden />
        <p className="text-sm">{t('loading')}</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex h-[calc(100dvh-65px)] flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="max-w-sm text-sm text-muted">{t('loadError')}</p>
        <button onClick={retry} className="rounded-full bg-brand-terracotta px-6 py-2 text-sm font-medium text-white hover:opacity-90">
          {t('retry')}
        </button>
      </div>
    );
  }

  const profileActive = Boolean(saved?.useAsProfilePicture) && !isDirty;

  return (
    <div className="relative flex h-[calc(100dvh-65px)] flex-col overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,460px)]">
      {/* ------------------------------------------------ preview */}
      <section
        aria-label={t('previewLabel')}
        className="relative flex h-[42dvh] shrink-0 flex-col transition-colors duration-500 lg:h-full"
        style={{ backgroundColor: config.background }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(255,255,255,0.35),transparent_65%)]" />

        <div className="relative z-10 flex items-center justify-between gap-2 p-3 sm:p-4">
          <button onClick={cancel} className="studio-chip" aria-label={t('cancel')}>
            <ChevronLeft className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">{t('back')}</span>
          </button>
          <div className="flex items-center gap-1.5">
            <button onClick={undo} disabled={!canUndo} className="studio-icon-btn" aria-label={t('undo')} title={`${t('undo')} (Ctrl+Z)`}>
              <Undo2 className="h-4 w-4" aria-hidden />
            </button>
            <button onClick={redo} disabled={!canRedo} className="studio-icon-btn" aria-label={t('redo')} title={`${t('redo')} (Ctrl+Shift+Z)`}>
              <Redo2 className="h-4 w-4" aria-hidden />
            </button>
            <span className="mx-1 h-5 w-px bg-black/10" aria-hidden />
            <button onClick={() => update(randomAvatar())} className="studio-icon-btn" aria-label={t('randomize')} title={t('randomize')}>
              <Shuffle className="h-4 w-4" aria-hidden />
            </button>
            <button onClick={() => setShowTemplates(true)} className="studio-icon-btn" aria-label={t('templatesButton')} title={t('templatesButton')}>
              <LayoutTemplate className="h-4 w-4" aria-hidden />
            </button>
            <button onClick={resetAvatar} className="studio-icon-btn" aria-label={t('resetAvatar')} title={t('resetAvatar')}>
              <RotateCcw className="h-4 w-4" aria-hidden />
            </button>
            <button onClick={() => void downloadPng()} disabled={isExporting} className="studio-icon-btn" aria-label={t('download')} title={t('download')}>
              {isExporting ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
            </button>
          </div>
        </div>

        <div className="relative z-0 min-h-0 flex-1 px-4 pb-2">
          <div key={pulse} className="avatar-pop absolute inset-x-4 inset-y-0">
            <AvatarSvg
              ref={svgRef}
              config={config}
              view={view}
              title={t('previewLabel')}
              withBackground={false}
              className="absolute inset-0 h-full w-full drop-shadow-[0_18px_30px_rgba(0,0,0,0.12)]"
            />
          </div>
        </div>

        <div className="relative z-10 flex justify-center pb-3 sm:pb-5">
          <div role="radiogroup" aria-label={t('zoom')} className="flex rounded-full bg-white/70 p-1 shadow-sm backdrop-blur dark:bg-black/40">
            {PREVIEW_VIEWS.map((v) => (
              <button
                key={v}
                role="radio"
                aria-checked={view === v}
                onClick={() => setView(v)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                  view === v ? 'bg-[#1F1B16] text-white' : 'text-[#1F1B16]/70 hover:text-[#1F1B16] dark:text-white/70',
                )}
              >
                {t(`views.${v}`)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ panel */}
      <aside className="flex min-h-0 flex-1 flex-col border-border bg-surface lg:border-s">
        <nav aria-label={t('categoriesLabel')} className="border-b border-border">
          <div role="tablist" className="no-scrollbar flex gap-1 overflow-x-auto px-2 py-2 [mask-image:linear-gradient(to_right,black_90%,transparent)] rtl:[mask-image:linear-gradient(to_left,black_90%,transparent)]">
            {STUDIO_CATEGORIES.map((c) => {
              const Icon = CATEGORY_ICONS[c.id];
              const active = c.id === category;
              return (
                <button
                  key={c.id}
                  role="tab"
                  aria-selected={active}
                  aria-controls="studio-panel"
                  onClick={(event) => {
                    selectCategory(c.id);
                    event.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                  }}
                  className={cn(
                    'flex min-w-[68px] flex-1 flex-col items-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition-colors',
                    active ? 'bg-brand-terracotta/10 text-brand-terracotta' : 'text-muted hover:bg-surface-hover hover:text-foreground',
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                  <span className="whitespace-nowrap">{t(`categories.${c.id}`)}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="flex items-center justify-between px-4 pt-4 sm:px-5">
          <h1 className="text-lg font-semibold">{t(`categories.${category}`)}</h1>
          <button onClick={resetCategory} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted hover:bg-surface-hover hover:text-foreground">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {t('resetCategory')}
          </button>
        </div>

        <div id="studio-panel" role="tabpanel" className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pb-6 pt-3 sm:px-5">
          {activeCategory.sections.map((section, index) => (
            <SectionView key={`${category}-${index}`} section={section} config={config} update={update} />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-surface px-4 py-3 sm:px-5">
          <button
            onClick={() => void toggleProfilePicture()}
            disabled={isSaving}
            aria-pressed={profileActive}
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors disabled:opacity-50',
              profileActive ? 'border-brand-terracotta bg-brand-terracotta/10 text-brand-terracotta' : 'border-border hover:border-brand-gold',
            )}
          >
            {profileActive ? <Check className="h-3.5 w-3.5" aria-hidden /> : <CircleUserRound className="h-3.5 w-3.5" aria-hidden />}
            {profileActive ? t('isProfilePicture') : t('setProfilePicture')}
          </button>
          <div className="ms-auto flex items-center gap-2">
            <button onClick={cancel} className="rounded-full px-4 py-2 text-sm text-muted hover:bg-surface-hover hover:text-foreground">
              {t('cancel')}
            </button>
            <button
              onClick={() => void persist()}
              disabled={isSaving || !isDirty}
              className="flex min-w-[112px] items-center justify-center gap-2 rounded-full bg-brand-terracotta px-6 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isSaving && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />}
              {isSaving ? t('saving') : isDirty ? t('save') : t('upToDate')}
            </button>
          </div>
        </div>
      </aside>

      {notice && (
        <div
          role="status"
          className={cn(
            'studio-toast fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-medium text-white shadow-lg',
            notice.tone === 'success' ? 'bg-[#1F1B16]' : 'bg-brand-terracotta',
          )}
        >
          {notice.text}
        </div>
      )}

      {showTemplates && (
        <TemplatePicker
          canClose={!saved?.isDefault || canUndo}
          onClose={() => setShowTemplates(false)}
          onPick={applyTemplate}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

type Update = (patch: Partial<AvatarConfig>, options?: { merge?: string; animate?: boolean }) => void;

function SectionView({ section, config, update }: { section: StudioSection; config: AvatarConfig; update: Update }) {
  switch (section.kind) {
    case 'options':
      return <OptionGrid field={section.field} view={section.view} tall={section.tall} config={config} update={update} />;
    case 'slider':
      return <SliderControl field={section.field} config={config} update={update} />;
    case 'colors':
      return <ColorControl field={section.field} palette={section.palette} config={config} update={update} />;
    case 'accessories':
      return <AccessoryGrid config={config} update={update} />;
    case 'outfits':
      return <OutfitPresets config={config} update={update} />;
  }
}

function SectionHeader({ label, value, children }: { label: string; value?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-baseline gap-2">
        <h2 className="text-sm font-medium" style={{ fontFamily: 'inherit' }}>
          {label}
        </h2>
        {value && <span className="truncate text-xs text-muted">{value}</span>}
      </div>
      {children}
    </div>
  );
}

function OptionGrid({
  field,
  view,
  tall,
  config,
  update,
}: {
  field: AvatarEnumKey;
  view: AvatarView;
  tall?: boolean;
  config: AvatarConfig;
  update: Update;
}) {
  const t = useTranslations('avatarStudio');
  const options = optionsFor(field);
  const current = config[field] as string;
  const index = options.indexOf(current);
  const step = (delta: number) => {
    const next = options[(index + delta + options.length) % options.length];
    update({ [field]: next } as Partial<AvatarConfig>);
  };

  return (
    <section>
      <SectionHeader label={t(`fields.${field}`)} value={t(`options.${field}.${current}`)}>
        <div className="flex gap-1">
          <button onClick={() => step(-1)} className="studio-step" aria-label={t('previous', { field: t(`fields.${field}`) })}>
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
          </button>
          <button onClick={() => step(1)} className="studio-step" aria-label={t('next', { field: t(`fields.${field}`) })}>
            <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
          </button>
        </div>
      </SectionHeader>
      <div className={cn('grid gap-2', tall ? 'grid-cols-5' : 'grid-cols-4')}>
        {options.map((option) => {
          const selected = option === current;
          const preview: AvatarConfig = { ...config, [field]: option };
          if (field === 'bottom' && (config.top === 'dress' || config.top === 'gown')) preview.top = 'tshirt';
          return (
            <button
              key={option}
              onClick={() => update({ [field]: option } as Partial<AvatarConfig>)}
              aria-pressed={selected}
              aria-label={t(`options.${field}.${option}`)}
              title={t(`options.${field}.${option}`)}
              className={cn('studio-tile group', selected && 'studio-tile-active')}
            >
              <AvatarSvg config={preview} view={view} className={cn('w-full', tall ? 'aspect-[4/9]' : 'aspect-square')} />
              <span className="block truncate px-1 py-1 text-[10.5px] leading-tight text-muted group-aria-pressed:text-foreground">
                {t(`options.${field}.${option}`)}
              </span>
              {selected && (
                <span className="absolute end-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-terracotta text-white">
                  <Check className="h-3 w-3" aria-hidden />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function SliderControl({ field, config, update }: { field: AvatarSliderKey; config: AvatarConfig; update: Update }) {
  const t = useTranslations('avatarStudio');
  const { min, max } = AVATAR_SLIDER_RANGES[field];
  const value = config[field];
  const percent = Math.round((value - 1) * 100);
  const id = `slider-${field}`;
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium">
          {t(`fields.${field}`)}
        </label>
        <button
          onClick={() => update({ [field]: 1 } as Partial<AvatarConfig>)}
          className="rounded-full px-2 py-0.5 text-xs tabular-nums text-muted hover:bg-surface-hover"
          title={t('resetValue')}
        >
          {percent === 0 ? t('neutral') : `${percent > 0 ? '+' : ''}${percent}%`}
        </button>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={value}
        onChange={(event) => update({ [field]: Number(event.target.value) } as Partial<AvatarConfig>, { merge: field, animate: false })}
        className="studio-range w-full"
        style={{ ['--fill' as string]: `${((value - min) / (max - min)) * 100}%` }}
      />
    </section>
  );
}

function ColorControl({
  field,
  palette,
  config,
  update,
}: {
  field: AvatarColorKey;
  palette: readonly string[];
  config: AvatarConfig;
  update: Update;
}) {
  const t = useTranslations('avatarStudio');
  const current = config[field].toUpperCase();
  const inPalette = palette.some((c) => c.toUpperCase() === current);
  return (
    <section>
      <SectionHeader label={t(`fields.${field}`)} value={current} />
      <div className="flex flex-wrap gap-2">
        {palette.map((color) => {
          const selected = color.toUpperCase() === current;
          return (
            <button
              key={color}
              onClick={() => update({ [field]: color.toUpperCase() } as Partial<AvatarConfig>, { animate: false })}
              aria-pressed={selected}
              aria-label={color}
              title={color}
              className={cn(
                'h-9 w-9 rounded-full border border-black/10 transition-transform hover:scale-110 focus-visible:scale-110',
                selected && 'ring-2 ring-brand-terracotta ring-offset-2 ring-offset-surface',
              )}
              style={{ backgroundColor: color }}
            />
          );
        })}
        <label
          className={cn(
            'relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-dashed border-border text-muted hover:border-brand-gold hover:text-foreground',
            !inPalette && 'ring-2 ring-brand-terracotta ring-offset-2 ring-offset-surface',
          )}
          style={!inPalette ? { backgroundColor: current } : undefined}
          title={t('customColor')}
        >
          <Pipette className={cn('h-4 w-4', !inPalette && 'text-white mix-blend-difference')} aria-hidden />
          <span className="sr-only">{t('customColor')}</span>
          <input
            type="color"
            value={current.toLowerCase()}
            onChange={(event) => update({ [field]: event.target.value.toUpperCase() } as Partial<AvatarConfig>, { merge: field, animate: false })}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
    </section>
  );
}

function AccessoryGrid({ config, update }: { config: AvatarConfig; update: Update }) {
  const t = useTranslations('avatarStudio');
  return (
    <section>
      <SectionHeader
        label={t('fields.accessories')}
        value={config.accessories.length === 0 ? t('noneSelected') : t('selectedCount', { count: config.accessories.length })}
      >
        {config.accessories.length > 0 && (
          <button onClick={() => update({ accessories: [] })} className="flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted hover:bg-surface-hover">
            <X className="h-3.5 w-3.5" aria-hidden />
            {t('removeAll')}
          </button>
        )}
      </SectionHeader>
      <p className="-mt-1 mb-3 text-xs text-muted">{t('accessoriesHint')}</p>
      <div className="grid grid-cols-4 gap-2">
        {ACCESSORY_OPTIONS.map((accessory: AvatarAccessory) => {
          const selected = config.accessories.includes(accessory);
          // Thumbnails show the avatar wearing the accessory (on top of current ones).
          const thumb = selected ? config : { ...config, accessories: toggleAccessory(config.accessories, accessory) };
          return (
            <button
              key={accessory}
              onClick={() => update({ accessories: toggleAccessory(config.accessories, accessory) })}
              aria-pressed={selected}
              title={t(`options.accessories.${accessory}`)}
              className={cn('studio-tile group', selected && 'studio-tile-active')}
            >
              <AvatarSvg config={thumb} view={ACCESSORY_VIEWS[accessory]} className="aspect-square w-full" />
              <span className="block truncate px-1 py-1 text-[10.5px] leading-tight text-muted group-aria-pressed:text-foreground">
                {t(`options.accessories.${accessory}`)}
              </span>
              {selected && (
                <span className="absolute end-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-terracotta text-white">
                  <Check className="h-3 w-3" aria-hidden />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function OutfitPresets({ config, update }: { config: AvatarConfig; update: Update }) {
  const t = useTranslations('avatarStudio');
  return (
    <section>
      <SectionHeader label={t('fields.outfits')} />
      <div className="grid grid-cols-4 gap-2">
        {OUTFIT_PRESETS.map((preset) => {
          const preview = { ...config, ...preset.patch };
          const selected = Object.entries(preset.patch).every(([key, value]) => config[key as keyof AvatarConfig] === value);
          return (
            <button
              key={preset.id}
              onClick={() => update(preset.patch)}
              aria-pressed={selected}
              className={cn('studio-tile group', selected && 'studio-tile-active')}
            >
              <AvatarSvg config={preview} view="outfit" className="aspect-[1/2] w-full" />
              <span className="block truncate px-1 py-1 text-[10.5px] leading-tight text-muted group-aria-pressed:text-foreground">
                {t(`outfits.${preset.id}`)}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function TemplatePicker({
  canClose,
  onClose,
  onPick,
}: {
  canClose: boolean;
  onClose: () => void;
  onPick: (config: AvatarConfig) => void;
}) {
  const t = useTranslations('avatarStudio');
  const [random, setRandom] = useState<AvatarConfig>(() => randomAvatar());
  const templates: AvatarTemplateId[] = ['masculine', 'feminine', 'androgynous'];

  useEffect(() => {
    if (!canClose) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canClose, onClose]);

  return (
    <div className="studio-fade fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="template-title">
      <div className="studio-rise max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-2xl sm:rounded-3xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="template-title" className="text-2xl font-semibold">
              {t('templatesTitle')}
            </h2>
            <p className="mt-1 text-sm text-muted">{t('templatesSubtitle')}</p>
          </div>
          {canClose && (
            <button onClick={onClose} className="studio-icon-btn shrink-0" aria-label={t('close')}>
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {templates.map((id) => (
            <button key={id} onClick={() => onPick(AVATAR_TEMPLATES[id])} className="studio-template">
              <AvatarSvg config={AVATAR_TEMPLATES[id]} view="full" className="aspect-[4/9] w-full" />
              <span className="studio-template-label">{t(`templates.${id}`)}</span>
            </button>
          ))}
          <div className="studio-template relative">
            <button onClick={() => onPick(random)} className="block w-full text-start">
              <AvatarSvg config={random} view="full" className="aspect-[4/9] w-full" />
              <span className="studio-template-label">{t('templates.random')}</span>
            </button>
            <button
              onClick={() => setRandom(randomAvatar())}
              className="studio-icon-btn absolute end-2 top-2"
              aria-label={t('shuffleRandom')}
              title={t('shuffleRandom')}
            >
              <Shuffle className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        <h3 className="mb-3 mt-7 text-sm font-medium text-muted">{t('looksTitle')}</h3>
        <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
          {AVATAR_STARTER_LOOKS.map((look) => (
            <button key={look.id} onClick={() => onPick(look.config)} className="studio-template w-28 shrink-0">
              <AvatarSvg config={look.config} view="bust" className="aspect-square w-full" />
              <span className="studio-template-label">{t(`looks.${look.id}`)}</span>
            </button>
          ))}
        </div>
        <p className="mt-5 text-xs text-muted">{t('templatesNote')}</p>
      </div>
    </div>
  );
}
