/**
 * The page a link leads to (#62): its description and link-preview tags, and the
 * preview image they point at. It lives beside the other Node script, outside
 * `src`, because it reads files from disk (the game's own code has no Node types).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url));
const html = read('../index.html').toString('utf8');
const SITE = 'https://kdaisho.github.io/redline/';

/** The content of `<meta name|property="key">`, or null. */
function meta(key: string): string | null {
  const m = new RegExp(`<meta\\s+(?:name|property)="${key}"\\s+content="([^"]*)"`).exec(html);
  return m ? m[1] : null;
}

describe('link preview (#62)', () => {
  it('has a description, and Open Graph and Twitter card tags that agree', () => {
    const description = meta('description');
    expect(description).toMatch(/delete the red/);
    expect(description!.length).toBeLessThanOrEqual(160);
    expect(meta('og:description')).toBe(description);
    expect(meta('twitter:description')).toBe(description);
    expect(meta('og:title')).toMatch(/^REDLINE/);
    expect(meta('twitter:title')).toBe(meta('og:title'));
    expect(meta('og:type')).toBe('website');
    expect(meta('og:url')).toBe(SITE);
    expect(meta('twitter:card')).toBe('summary_large_image');
  });

  it('points at the preview image by its absolute Pages URL', () => {
    expect(meta('og:image')).toBe(`${SITE}og.png`);
    expect(meta('twitter:image')).toBe(`${SITE}og.png`);
    expect(meta('og:image:alt')).toBeTruthy();
  });

  it('the image is in public/ (served from the site root) and is the size the tags say', () => {
    const png = read('../public/og.png');
    expect(png.subarray(1, 4).toString('latin1')).toBe('PNG');
    // IHDR: width and height, big-endian, at bytes 16 and 20
    expect(String(png.readUInt32BE(16))).toBe(meta('og:image:width'));
    expect(String(png.readUInt32BE(20))).toBe(meta('og:image:height'));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(png.length).toBeLessThan(1024 * 1024);
  });

  it('the README links to the game and shows the same image', () => {
    const readme = read('../README.md').toString('utf8');
    expect(readme).toContain(SITE);
    expect(readme).toContain('(public/og.png)');
  });
});
