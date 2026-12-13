import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MESSAGES } from './messages';

// Guard against raw keys like "results.reviewN" ever reaching the screen: every key
// the code asks for must exist in the English catalog (the fallback for all
// languages), and Norwegian (the app's original language) must have the same set.

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) {
      if (f !== 'locales') walk(p, out);
    } else if (/\.tsx?$/.test(f) && !/\.test\./.test(f)) out.push(p);
  }
  return out;
}

const src = walk(join(__dirname, '..')).map((p) => readFileSync(p, 'utf8')).join('\n');
const KEY = /'([a-z][\w]*(?:\.[\w]+)+)'/g;
const used = new Set<string>();
for (const m of src.matchAll(KEY)) used.add(m[1]);
const plural = new Set(
  [...src.matchAll(/\btp\(\s*'([\w.]+)'/g)].flatMap((m) => [`${m[1]}_one`, `${m[1]}_other`]),
);

describe('i18n keys', () => {
  const en = MESSAGES.en;
  const known = new Set(Object.keys(en));

  it('every key used in code exists in English', () => {
    const prefixes = new Set([...known].map((k) => k.split('.')[0]));
    const missing = [...used]
      .filter((k) => prefixes.has(k.split('.')[0]) && !/\.(tsx?|svg|png|css)$/.test(k))
      .filter((k) => !known.has(k) && !known.has(`${k}_one`));
    expect(used.size).toBeGreaterThan(50); // the scan itself must find keys
    expect(missing).toEqual([]);
    expect([...plural].filter((k) => !known.has(k))).toEqual([]);
  });

  it('Norwegian and English define the same keys', () => {
    expect(Object.keys(MESSAGES.nb).sort()).toEqual(Object.keys(en).sort());
  });
});
