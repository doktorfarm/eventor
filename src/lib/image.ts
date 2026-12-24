/**
 * Shrinks a chosen picture in the browser until it fits in a database field.
 * Returns null when the file is not a picture the browser can open.
 */
export async function shrinkImage(
  file: File,
  { maxSide, maxChars, transparent }: { maxSide: number; maxChars: number; transparent: boolean }
): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    for (let attempt = 0; attempt < 8; attempt++, scale *= 0.8) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      if (!transparent) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = transparent ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.82);
      if (data.length <= maxChars) return data;
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
