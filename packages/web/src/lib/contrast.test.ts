import { describe, expect, it } from 'vitest';
import tokensCss from '../kit/tokens.css?raw';
import appCss from '../app.css?raw';

/**
 * The palette is checked here rather than by eye, because a color that reads
 * fine to one person can be unreadable to another and nothing in the build
 * catches it. WCAG 2.2 AA asks for 4.5:1 on body text, 3:1 on large text and on
 * the non-text parts of a control.
 *
 * Colors come from the vendored kit tokens with the Watchbridge preset applied,
 * and the tinted grounds are rebuilt the way the kit and app.css mix them.
 */

const AA_TEXT = 4.5;
const AA_NON_TEXT = 3;

type Rgba = [number, number, number, number];

function block(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in tokens.css`);
  return css.slice(start, css.indexOf('}', start));
}

function readTokens(): Record<string, string> {
  const tokens: Record<string, string> = {};
  const scopes = [block(tokensCss, ':root'), block(tokensCss, '[data-project="watchbridge"]')];
  for (const scope of scopes) {
    for (const [, name, value] of scope.matchAll(/--([\w-]+):\s*([^;]+);/g)) tokens[name!] = value!.trim();
  }
  return tokens;
}

const TOKENS = readTokens();

function parse(value: string): Rgba {
  const v = value.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) {
    const h = hex[1]!;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1) as Rgba;
  }
  const rgba = /^rgba?\(([^)]+)\)$/i.exec(v);
  if (rgba) {
    const [r, g, b, a = '1'] = rgba[1]!.split(',').map((s) => s.trim());
    return [Number(r), Number(g), Number(b), Number(a)];
  }
  throw new Error(`Cannot read color ${value}`);
}

const token = (name: string): Rgba => {
  const value = TOKENS[name];
  if (!value) throw new Error(`Token --${name} is missing`);
  return parse(value.startsWith('var(') ? TOKENS[value.slice(6, -1)]! : value);
};

/** Flatten a translucent color onto an opaque ground, as the browser composites it. */
function over([r, g, b, a]: Rgba, [gr, gg, gb]: Rgba): Rgba {
  const mix = (f: number, k: number) => f * a + k * (1 - a);
  return [mix(r, gr), mix(g, gg), mix(b, gb), 1];
}

const toLinear = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function toOklab([r, g, b]: Rgba): [number, number, number] {
  const [lr, lg, lb] = [r, g, b].map(toLinear) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, A, B]: [number, number, number]): Rgba {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(255, Math.max(0, fromLinear(v))));
  return [rgb[0]!, rgb[1]!, rgb[2]!, 1];
}

/** `color-mix(in oklab, a p%, b)` for two opaque colors. */
function mixOklab(a: Rgba, p: number, b: Rgba): Rgba {
  const [x, y] = [toOklab(a), toOklab(b)];
  return fromOklab([0, 1, 2].map((i) => x[i]! * p + y[i]! * (1 - p)) as [number, number, number]);
}

/** `color-mix(in oklab, a p%, transparent)` composited onto a ground. */
const tintOver = (a: Rgba, p: number, ground: Rgba): Rgba => over([a[0], a[1], a[2], p], ground);

function luminance([r, g, b]: Rgba): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const wall = token('wall');
const surface = token('surface');
const panel = token('panel');
const glassSolid = token('glass-solid');
const GROUNDS = { wall, surface, panel, 'glass-solid': glassSolid };

describe('the app stylesheet adds no colors of its own', () => {
  it('uses kit tokens only', () => {
    expect(appCss).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
});

describe('text colors meet AA on every surface they sit on', () => {
  for (const fg of ['ink', 'ink-2', 'ink-3', 'up-text', 'warn-text', 'down-text'] as const) {
    for (const [name, ground] of Object.entries(GROUNDS)) {
      it(`${fg} on ${name}`, () => {
        expect(contrast(token(fg), ground)).toBeGreaterThanOrEqual(AA_TEXT);
      });
    }
  }

  it('ink-3 on the quiet fill of a card, for tags and tile labels', () => {
    const fill = over(token('fill-quiet'), surface);
    expect(contrast(token('ink-3'), fill)).toBeGreaterThanOrEqual(AA_TEXT);
  });
});

describe('button labels meet AA in every state', () => {
  it('on-ink on the ink button, resting and hovered', () => {
    expect(contrast(token('on-ink'), token('ink'))).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrast(token('on-ink'), parse('#ffffff'))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  for (const [name, ground] of Object.entries(GROUNDS)) {
    it(`ink on the tint button over ${name}, resting and hovered`, () => {
      expect(contrast(token('ink'), over(token('tint'), ground))).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrast(token('ink'), over(token('tint-hover'), ground))).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it(`down-text on the danger button over ${name}, resting and hovered`, () => {
      for (const p of [0.12, 0.2]) {
        expect(contrast(token('down-text'), tintOver(token('down'), p, ground))).toBeGreaterThanOrEqual(AA_TEXT);
      }
    });
  }
});

describe('notices and tags stay readable on their own tint', () => {
  for (const tone of ['up', 'warn', 'down'] as const) {
    it(`${tone} notice: body text on its 7% ground`, () => {
      const ground = mixOklab(token(tone), 0.07, surface);
      expect(contrast(token('ink'), ground)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrast(token('ink-2'), ground)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrast(token('ink-3'), ground)).toBeGreaterThanOrEqual(AA_TEXT);
    });

    it(`${tone} tag: its label on a 10% tint over a card`, () => {
      const ground = tintOver(token(tone), 0.1, surface);
      expect(contrast(token(`${tone}-text`), ground)).toBeGreaterThanOrEqual(AA_TEXT);
    });
  }

  it('the chip a toggle turns on: on-ink on ink', () => {
    expect(contrast(token('on-ink'), token('ink'))).toBeGreaterThanOrEqual(AA_TEXT);
  });
});

describe('non-text UI meets the 3:1 bar', () => {
  it('the focus ring is visible on every surface', () => {
    for (const ground of Object.values(GROUNDS)) {
      expect(contrast(token('focus-color'), ground)).toBeGreaterThanOrEqual(AA_NON_TEXT);
    }
  });

  it('a checked box and a pressed chip stand out from their card', () => {
    expect(contrast(token('ink'), surface)).toBeGreaterThanOrEqual(AA_NON_TEXT);
  });

  it('status dots are distinguishable from their card', () => {
    for (const tone of ['up', 'warn', 'down'] as const) {
      expect(contrast(token(tone), surface)).toBeGreaterThanOrEqual(AA_NON_TEXT);
    }
  });

  it('the Watchbridge accent reads against the wall', () => {
    expect(TOKENS.accent).toBe('#4ade80');
    expect(contrast(token('accent'), wall)).toBeGreaterThanOrEqual(AA_NON_TEXT);
  });
});
