import React, { useEffect, useState } from 'react';
import { Package, Dumbbell } from 'lucide-react';
import type { Product } from '../types/marketplace';

interface ProductVisualProps {
  product: Product;
  className?: string;
}

import courseStudioCoverImg from '../assets/images/course_studio_cover_1796536180555.jpg';
import aiWorkspaceBannerImg from '../assets/images/ai_workspace_banner_1796536181088.jpg';
import digitalBundlePreviewImg from '../assets/images/digital_bundle_preview_1796536180926.jpg';

export const COURSE_DEFAULT_IMAGE = courseStudioCoverImg;
export const AI_DEFAULT_IMAGE = aiWorkspaceBannerImg;
export const DIGITAL_DEFAULT_IMAGE = digitalBundlePreviewImg;

export function normalizeProductImages(images: unknown): string[] {
  if (Array.isArray(images)) {
    return images.filter((u): u is string => typeof u === 'string' && u.trim().length > 0);
  }
  if (images && typeof images === 'object') {
    return Object.values(images).filter(
      (u): u is string => typeof u === 'string' && u.trim().length > 0
    );
  }
  return [];
}

export function ProductVisual({ product, className = 'w-full h-full' }: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  const fallbackPhoto =
    product.productType === 'online_course'
      ? COURSE_DEFAULT_IMAGE
      : product.productType === 'ai_subscription'
      ? AI_DEFAULT_IMAGE
      : product.productType === 'digital'
      ? DIGITAL_DEFAULT_IMAGE
      : '';

  const normalized = normalizeProductImages(product.images);
  const primaryImage = normalized[0] || fallbackPhoto;

  useEffect(() => {
    setImgError(false);
  }, [primaryImage]);

  if (primaryImage && !imgError) {
    return (
      <img
        src={primaryImage}
        alt={product.name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${className} object-cover`}
      />
    );
  }

  return (
    <div
      className={`${className} bg-gradient-to-br from-slate-100 to-slate-200 text-slate-700 p-5 flex flex-col items-center justify-center gap-2 text-center select-none`}
    >
      {product.categoryId === 'cat-sports' ? (
        <Dumbbell className="w-8 h-8 text-blue-700" aria-hidden="true" />
      ) : (
        <Package className="w-8 h-8 text-blue-700" aria-hidden="true" />
      )}
      <span className="text-xs font-medium text-slate-600 line-clamp-2 max-w-[18ch]">
        {product.name}
      </span>
    </div>
  );
}
