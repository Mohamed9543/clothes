'use client';

import { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { LocaleSwitcher } from './locale-switcher';
import { SearchBar } from './search-bar';
import { ThemeToggle } from './theme-toggle';

/**
 * Phone/tablet navigation (below lg): the links, search, language and theme
 * that don't fit in the top bar on a narrow screen.
 */
export function MobileMenu({ isAdmin }: { isAdmin: boolean }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Close after navigating (state derived from the path, no effect needed).
  if (isOpen && pathname !== openedAt) {
    setIsOpen(false);
  }

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setIsOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [isOpen]);

  const close = () => setIsOpen(false);
  const links = isAdmin
    ? [{ href: '/admin', label: t('admin') }]
    : [
        { href: '/', label: t('home') },
        { href: '/catalogue', label: t('catalog') },
        { href: '/lookbook', label: t('lookbook') },
        { href: '/a-propos', label: t('about') },
      ];

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        onClick={() => {
          setOpenedAt(pathname);
          setIsOpen((open) => !open);
        }}
        aria-expanded={isOpen}
        aria-controls="mobile-menu"
        aria-label={isOpen ? t('closeMenu') : t('menu')}
        className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-background"
      >
        {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {isOpen && (
        <div
          ref={panelRef}
          id="mobile-menu"
          className="studio-rise absolute inset-x-0 top-full z-50 border-b border-border bg-surface px-4 pb-5 pt-4 shadow-lg"
        >
          {!isAdmin && (
            <SearchBar className="relative block w-full" onSearch={close} />
          )}
          <nav className="mt-3 flex flex-col">
            {links.map((link) => {
              const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={close}
                  aria-current={active ? 'page' : undefined}
                  className="rounded-xl px-3 py-3 text-base font-medium hover:bg-background aria-[current=page]:text-brand-terracotta"
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border px-3 pt-4">
            <label className="flex items-center gap-3 text-sm text-muted">
              {t('language')}
              <LocaleSwitcher className="rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-foreground" />
            </label>
            <div className="flex items-center gap-2 text-sm text-muted">
              {t('theme')}
              <ThemeToggle />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
