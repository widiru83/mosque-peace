export interface Dimensions {
  width: number;
  height: number;
}

export interface DownscaledImageResult {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Computes proportional target dimensions without upscaling or aspect-ratio distortion.
 */
export function computeDownscaledDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth = 1200,
): Dimensions {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const safeMax = Math.max(1, Math.round(maxWidth));

  if (safeW <= safeMax) {
    return { width: safeW, height: safeH };
  }

  const ratio = safeMax / safeW;
  return {
    width: safeMax,
    height: Math.max(1, Math.round(safeH * ratio)),
  };
}

/**
 * Fits an image's natural dimensions inside a target bounding box while preserving aspect ratio.
 */
export function fitDimensionsInsideBox(
  imgWidth: number,
  imgHeight: number,
  boxWidth: number,
  boxHeight: number,
): Dimensions {
  const safeW = Math.max(1, imgWidth);
  const safeH = Math.max(1, imgHeight);
  const scale = Math.min(boxWidth / safeW, boxHeight / safeH);
  return {
    width: safeW * scale,
    height: safeH * scale,
  };
}

/**
 * Downscales an image Blob via an offscreen Canvas to JPEG (default maxWidth 1200px, quality 0.72),
 * and immediately revokes object URLs and clears canvas memory.
 */
export function downscaleImageBlobToJpegDataUrl(
  blob: Blob,
  maxWidth = 1200,
  quality = 0.72,
): Promise<DownscaledImageResult> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    let canvas: HTMLCanvasElement | null = null;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
        canvas = null;
      }
    };

    img.onload = () => {
      try {
        const target = computeDownscaledDimensions(
          img.naturalWidth || img.width,
          img.naturalHeight || img.height,
          maxWidth,
        );
        canvas = document.createElement('canvas');
        canvas.width = target.width;
        canvas.height = target.height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          reject(new Error('Canvas 2D context tidak tersedia.'));
          return;
        }

        // Fill white background for transparent PNG/WEBP before JPEG export
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, target.width, target.height);
        ctx.drawImage(img, 0, 0, target.width, target.height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        cleanup();
        resolve({ dataUrl, width: target.width, height: target.height });
      } catch (err) {
        cleanup();
        reject(err instanceof Error ? err : new Error('Gagal memproses gambar.'));
      }
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Gagal memuat gambar untuk downscale PDF.'));
    };

    img.src = objectUrl;
  });
}
