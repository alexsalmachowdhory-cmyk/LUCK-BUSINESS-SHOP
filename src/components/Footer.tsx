import React from 'react';
import { Lock } from 'lucide-react';
import type { PublicSettings } from '../types/marketplace';
import { SocialButtonsBar } from './SocialIcons';
import type { AppView } from './StoreHeader';

interface FooterProps {
  settings: PublicSettings;
  onNavigate: (view: AppView) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#061A3E] text-slate-300 border-t border-slate-800">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-3">
          <p className="text-lg font-display font-extrabold text-white tracking-tight">
            {settings.storeName}
          </p>
          <p className="text-sm text-slate-400 max-w-md">
            {settings.tagline}. Owned and operated by {settings.ownerName}. Reliable physical goods, authorized AI subscriptions, courses, and digital assets across Bangladesh.
          </p>
          <div className="pt-2">
            <SocialButtonsBar socialLinks={settings.socialLinks} variant="footer" />
          </div>
        </div>

        <div className="md:col-span-3 space-y-2.5 text-sm">
          <p className="font-display font-bold text-white">Marketplace</p>
          <ul className="space-y-1.5 text-slate-400">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('catalog')}
                className="hover:text-white cursor-pointer"
              >
                All Products
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('subscriptions')}
                className="hover:text-white cursor-pointer"
              >
                AI Subscriptions
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('courses')}
                className="hover:text-white cursor-pointer"
              >
                Online Courses
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('digital')}
                className="hover:text-white cursor-pointer"
              >
                Digital Products
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4 space-y-2.5 text-sm">
          <p className="font-display font-bold text-white">Customer Service</p>
          <ul className="space-y-1.5 text-slate-400">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('track')}
                className="hover:text-white cursor-pointer"
              >
                Track Your Order
              </button>
            </li>
            <li className="font-mono text-xs text-slate-300">
              WhatsApp: +{settings.whatsappNumber}
            </li>
            <li className="text-xs text-slate-400">{settings.contactEmail}</li>
            <li className="text-xs text-slate-400">{settings.contactLocation}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/80">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} {settings.storeName} · {settings.ownerName}. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <span className="text-slate-400">Shop Smart, Live Better</span>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-yellow-400/30 bg-white/5 text-yellow-300 hover:bg-white/10 transition-colors cursor-pointer font-semibold"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Admin Login</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
