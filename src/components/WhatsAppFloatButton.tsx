import React from 'react';
import { MessageCircle } from 'lucide-react';
import { sanitizeExternalUrl } from '../lib/formatters';

interface WhatsAppFloatButtonProps {
  whatsappNumber: string;
  ownerName: string;
}

export function WhatsAppFloatButton({ whatsappNumber, ownerName }: WhatsAppFloatButtonProps) {
  const cleanNum = whatsappNumber.replace(/\D/g, '') || '8801871112798';
  const message = encodeURIComponent(
    `Hello ${ownerName}, I would like live chat support from LUCK BUSINESS SHOP.`
  );
  const href = sanitizeExternalUrl(`https://wa.me/${cleanNum}?text=${message}`);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Live Chat on WhatsApp"
      className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white shadow-xl border border-white/25 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
    >
      <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
      <span className="text-xs sm:text-sm font-display font-bold whitespace-nowrap">
        Live Chat
      </span>
    </a>
  );
}
