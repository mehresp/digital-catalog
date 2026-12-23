'use client';
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CatalogThemeVariant } from './CatalogInteractiveShell';
import {
  CATALOG_INSTAGRAM_CONFIG,
  getActiveInstagramConfig,
  type CatalogInstagramConfig,
} from './instagram-config';

const TRIGGER_CLASSES: Record<CatalogThemeVariant, string> = {
  obsidian:
    'inline-flex items-center gap-2 rounded-xl border border-blue-500/35 bg-[#0d162a]/90 px-3.5 py-2 font-semibold text-slate-100 transition hover:border-sky-400/70 hover:bg-blue-600/20 hover:text-sky-200 hover:shadow-[0_0_20px_-6px_rgba(56,189,248,0.65)]',
  arctic:
    'inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-800 shadow-xs transition hover:border-blue-400 hover:bg-blue-50/70 hover:text-blue-700',
  cyber:
    'inline-flex items-center gap-2 rounded-xl border border-sky-400/30 bg-white/10 px-3.5 py-2 font-semibold text-white backdrop-blur transition hover:border-sky-400/70 hover:bg-blue-600/25 hover:text-sky-200',
};

const TRIGGER_ICON_CLASSES: Record<CatalogThemeVariant, string> = {
  obsidian: 'h-4 w-4 text-sky-400',
  arctic: 'h-4 w-4 text-blue-600',
  cyber: 'h-4 w-4 text-sky-300',
};

function InstagramIcon({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function InstagramProfileAction({
  businessName,
  variant,
  config = CATALOG_INSTAGRAM_CONFIG,
}: {
  businessName: string;
  variant: CatalogThemeVariant;
  config?: CatalogInstagramConfig;
}) {
  const activeConfig = getActiveInstagramConfig(config);
  const [isOpen, setIsOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) {
          return;
        }
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (!active || active === first || !dialogRef.current.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !dialogRef.current.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(focusTimer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleClose]);

  if (!activeConfig) {
    return null;
  }

  const isDarkModal = variant === 'obsidian' || variant === 'cyber';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={`مشاهده پیش‌نمایش صفحه اینستاگرام ${activeConfig.displayHandle}`}
        onClick={() => setIsOpen(true)}
        className={TRIGGER_CLASSES[variant]}
      >
        <InstagramIcon className={TRIGGER_ICON_CLASSES[variant]} />
        <span>اینستاگرام</span>
      </button>

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#03060f]/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={handleClose}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="instagram-modal-title"
            aria-describedby="instagram-modal-desc"
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-md overflow-hidden rounded-t-3xl border p-6 shadow-2xl sm:rounded-3xl sm:p-7 ${
              isDarkModal
                ? 'border-slate-700/80 bg-[#0b1222] bg-tech-grid-dark text-slate-100 shadow-[0_28px_80px_-20px_rgba(37,99,235,0.45)]'
                : 'border-slate-200 bg-white bg-tech-grid-light text-[#090d16] shadow-[0_28px_80px_-24px_rgba(15,23,42,0.35)]'
            }`}
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
                isDarkModal
                  ? 'bg-gradient-to-l from-transparent via-sky-400 to-transparent'
                  : 'bg-gradient-to-l from-transparent via-blue-600 to-transparent'
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-36 ${
                isDarkModal
                  ? 'bg-[radial-gradient(ellipse_70%_70%_at_50%_-10%,rgba(37,99,235,0.28),transparent_78%)]'
                  : 'bg-[radial-gradient(ellipse_70%_70%_at_50%_-10%,rgba(37,99,235,0.12),transparent_78%)]'
              }`}
            />

            <button
              ref={closeBtnRef}
              type="button"
              onClick={handleClose}
              aria-label="بستن پنجره اینستاگرام"
              className={`absolute left-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-md transition ${
                isDarkModal
                  ? 'border-slate-700 bg-[#0a1020]/85 text-slate-200 hover:border-blue-500 hover:text-white'
                  : 'border-slate-200 bg-white/90 text-slate-700 hover:border-blue-400 hover:text-blue-700'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>

            <div className="relative flex flex-col items-center pt-2 text-center">
              <div className="relative mb-5">
                <div className="h-24 w-24 rounded-full bg-gradient-to-tr from-blue-600 via-sky-400 to-indigo-500 p-[3px] shadow-[0_0_28px_-6px_rgba(37,99,235,0.65)]">
                  <div
                    className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full ${
                      isDarkModal ? 'bg-[#080d1a]' : 'bg-white'
                    }`}
                  >
                    {avatarFailed ? (
                      <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-tr from-blue-700 via-blue-600 to-sky-500 text-white">
                        <InstagramIcon className="h-10 w-10" />
                      </div>
                    ) : (
                      <img
                        src={activeConfig.avatarSrc}
                        alt={`تصویر پروفایل اینستاگرام ${activeConfig.displayHandle}`}
                        onError={() => setAvatarFailed(true)}
                        className="h-full w-full rounded-full object-cover"
                      />
                    )}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 flex h-8 w-8 items-center justify-center rounded-full border-2 bg-blue-600 text-white shadow-[0_0_14px_rgba(37,99,235,0.6)] ${
                    isDarkModal ? 'border-[#0b1222]' : 'border-white'
                  }`}
                >
                  <InstagramIcon className="h-4 w-4" />
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-semibold ${
                  isDarkModal
                    ? 'border-blue-500/35 bg-blue-500/12 text-sky-300'
                    : 'border-blue-200 bg-blue-50 text-blue-700'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isDarkModal ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.9)]' : 'bg-blue-600'
                  }`}
                />
                {activeConfig.badgeLabel}
              </span>

              <h2
                id="instagram-modal-title"
                className={`mt-3 text-lg font-extrabold tracking-tight sm:text-xl ${
                  isDarkModal ? 'text-white' : 'text-[#090d16]'
                }`}
              >
                {businessName}
              </h2>

              <span
                dir="ltr"
                className={`mt-2 inline-flex items-center rounded-lg border px-3 py-1 font-mono text-xs font-semibold sm:text-sm ${
                  isDarkModal
                    ? 'border-slate-700/90 bg-[#070d1b] text-sky-300'
                    : 'border-slate-200 bg-slate-50 text-blue-700'
                }`}
              >
                {activeConfig.displayHandle}
              </span>

              <p
                id="instagram-modal-desc"
                className={`mt-4 max-w-sm text-sm leading-relaxed ${
                  isDarkModal ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                {activeConfig.invitationText}
              </p>

              <div className="mt-6 flex w-full flex-col gap-2.5">
                <a
                  href={activeConfig.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-[0_10px_28px_-8px_rgba(37,99,235,0.85)] transition hover:bg-blue-500"
                >
                  <InstagramIcon className="h-4 w-4 shrink-0" />
                  <span>{activeConfig.ctaLabel}</span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M7 17 17 7M7 7h10v10" />
                  </svg>
                </a>

                <button
                  type="button"
                  onClick={handleClose}
                  className={`inline-flex w-full items-center justify-center rounded-xl border px-5 py-2.5 text-sm font-semibold transition ${
                    isDarkModal
                      ? 'border-slate-700/90 bg-slate-900/70 text-slate-300 hover:border-slate-500 hover:text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  بستن
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
