export function getYouTubeEmbedUrl(url: string): string | null {
  const clean = url.trim();
  const match = clean.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  );
  if (!match) return null;
  return `https://www.youtube-nocookie.com/embed/${match[1]}`;
}

export function isDirectVideoUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  return (
    clean.endsWith('.mp4') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.ogg') ||
    clean.includes('.mp4?') ||
    clean.includes('.webm?')
  );
}

/**
 * Compresses an uploaded image file to a lightweight JPEG data URL (< 180 KB)
 * so it safely fits inside a Firestore document well below the 1 MB limit.
 */
export async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('অনুগ্রহ করে একটি বৈধ ছবি (JPG, PNG বা WebP) নির্বাচন করুন।');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
      element.src = bitmapUrl;
    });

    const maxWidth = 960;
    const scale = Math.min(1, maxWidth / img.width);
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('ছবি প্রসেস করতে সমস্যা হয়েছে।');
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.78;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > 220000 && quality > 0.35) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > 240000) {
      throw new Error('ছবিটি অনেক বড়। অনুগ্রহ করে ছোট ছবি বা ইমেজ লিংক ব্যবহার করুন।');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
