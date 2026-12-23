/**
 * Pictures on their way to the graphics card, decoded away from the game's own thread.
 *
 * Safari gets plain <img> elements. There, sending an ImageBitmap to the card stopped the whole game for 15 seconds at a time (measured on
 * 2026-12-23 on a Mac with Safari from macOS 26, a virtual machine). An <img> did not.
 */
export type Decoded = ImageBitmap | HTMLImageElement;

const SAFARI = /^((?!chrome|chromium|android|epiphany).)*version\/[\d.]+.*safari/i.test(navigator.userAgent);

/** An <img> of these bytes, loaded. */
export async function element(blob: Blob): Promise<HTMLImageElement> {
  const image = new Image(), address = URL.createObjectURL(blob);
  try {
    await new Promise((done, failed) => { image.onload = done; image.onerror = failed; image.src = address; });
    if (SAFARI) await image.decode().catch(() => {}); // it can also be decoded late
  } finally { URL.revokeObjectURL(address); }
  return image;
}

/** The pixels as they are stored: no colour conversion, and transparency not multiplied in. `spare` saves decoding it twice where an <img> is used. */
export async function decode(blob: Blob, spare?: Promise<HTMLImageElement>): Promise<Decoded> {
  return SAFARI ? spare ?? element(blob) : createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

/** Frees the pixels at once where that is possible. */
export const release = (image: Decoded) => { if ('close' in image) image.close(); };
