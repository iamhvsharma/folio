const fontCache = new Map<string, ArrayBuffer>();

/** Loads a Google Font subset as TTF for `ImageResponse` (Satori can't read woff2). Null on failure. */
export async function googleFont(family: string, text: string): Promise<ArrayBuffer | null> {
  const key = `${family}:${text}`;
  if (fontCache.has(key)) return fontCache.get(key)!;
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const data = await (await fetch(url)).arrayBuffer();
    fontCache.set(key, data);
    return data;
  } catch {
    return null;
  }
}
