/**
 * Compresses an image File in the browser using HTML5 Canvas into a lightweight
 * JPEG data URL (~40-140KB) so it renders reliably across Firebase RTDB,
 * local server storage, Dev preview, and production deployments without
 * Firebase Storage CORS delays or broken ephemeral file links.
 */
export async function compressImageToDataUrl(
  file: File,
  maxDimension = 960,
  quality = 0.82
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not load selected image file.'));
      el.src = objectUrl;
    });

    let { naturalWidth: w, naturalHeight: h } = img;
    if (!w || !h) {
      throw new Error('Could not read image dimensions.');
    }

    if (w > maxDimension || h > maxDimension) {
      const ratio = Math.min(maxDimension / w, maxDimension / h);
      w = Math.max(1, Math.round(w * ratio));
      h = Math.max(1, Math.round(h * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processor unavailable.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length > 260_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.68);
    }
    if (dataUrl.length > 400_000) {
      const smallerCanvas = document.createElement('canvas');
      smallerCanvas.width = Math.max(1, Math.round(w * 0.7));
      smallerCanvas.height = Math.max(1, Math.round(h * 0.7));
      const sctx = smallerCanvas.getContext('2d');
      if (sctx) {
        sctx.fillStyle = '#FFFFFF';
        sctx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
        sctx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
        dataUrl = smallerCanvas.toDataURL('image/jpeg', 0.68);
      }
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareProductImageUrl(
  file: File,
  _folder: 'public/products' | 'public/banners' | 'public/courses' = 'public/products'
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  return compressImageToDataUrl(file);
}
