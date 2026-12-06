import React from 'react';
import { sanitizeExternalUrl } from '../lib/formatters';

export function FacebookIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22.675 0h-21.35C.595 0 0 .595 0 1.326v21.348C0 23.405.595 24 1.326 24H12.82v-9.294H9.692v-3.622h3.128V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.622h-3.12V24h6.116C23.405 24 24 23.405 24 22.674V1.326C24 .595 23.405 0 22.675 0z" />
    </svg>
  );
}

export function TelegramIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
    </svg>
  );
}

export function YouTubeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

interface SocialButtonsBarProps {
  socialLinks: {
    facebook: string;
    telegram: string;
    youtube: string;
  };
  variant?: 'hero' | 'light' | 'footer';
}

export function SocialButtonsBar({ socialLinks, variant = 'light' }: SocialButtonsBarProps) {
  const baseBtn =
    'inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-transform duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400';

  const variantClasses =
    variant === 'hero'
      ? 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
      : variant === 'footer'
      ? 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700'
      : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200';

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <a
        href={sanitizeExternalUrl(socialLinks.facebook)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Follow LUCK BUSINESS SHOP on Facebook"
        className={`${baseBtn} ${variantClasses}`}
      >
        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#1877F2] text-white">
          <FacebookIcon className="w-3.5 h-3.5" />
        </span>
        <span>Facebook</span>
      </a>

      <a
        href={sanitizeExternalUrl(socialLinks.telegram)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Join LUCK BUSINESS SHOP Telegram Channel"
        className={`${baseBtn} ${variantClasses}`}
      >
        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#229ED9] text-white">
          <TelegramIcon className="w-3.5 h-3.5" />
        </span>
        <span>Telegram</span>
      </a>

      <a
        href={sanitizeExternalUrl(socialLinks.youtube)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Subscribe to Gopal Dada Animation on YouTube"
        className={`${baseBtn} ${variantClasses}`}
      >
        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#FF0000] text-white">
          <YouTubeIcon className="w-3.5 h-3.5" />
        </span>
        <span>YouTube</span>
      </a>
    </div>
  );
}
