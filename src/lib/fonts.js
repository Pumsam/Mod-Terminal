'use strict';

// Curated type systems for the whole interface. All font files are local;
// switching a preset must never trigger an external network request.
// Every preset bundles Cyrillic + Latin glyphs so Russian and English UI look
// identical in style (no silent fallback to the default font).

export const FONT_PRESETS = [
  {
    id: 'terminal',
    font: 'Rubik',
    display: 'Play',
    mono: 'JetBrains Mono',
    sample: 'Аа Бб 123',
  },
  {
    id: 'inter',
    font: 'Inter',
    display: 'Inter',
    mono: 'JetBrains Mono',
    sample: 'Аа Бб 123',
  },
  {
    id: 'russo',
    font: 'Inter',
    display: 'Russo One',
    mono: 'JetBrains Mono',
    sample: 'Аа Бб 123',
  },
  {
    id: 'play',
    font: 'Rubik',
    display: 'Rubik',
    mono: 'JetBrains Mono',
    sample: 'Аа Бб 123',
  },
  {
    id: 'mono',
    font: 'JetBrains Mono',
    display: 'JetBrains Mono',
    mono: 'JetBrains Mono',
    sample: 'Аа Бб 123',
  },
  {
    id: 'system',
    font: 'Segoe UI Variable Text',
    display: 'Segoe UI',
    mono: 'Cascadia Mono',
    sample: 'Аа Бб 123',
  },
  {
    id: 'classic',
    font: 'Manrope',
    display: 'Unbounded',
    mono: 'JetBrains Mono',
    sample: 'Аа Бб 123',
  },
];

const FALLBACK = FONT_PRESETS[0];

const STACKS = {
  interface: "'{font}', 'Rubik', 'Manrope', 'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif",
  display: "'{display}', 'Play', 'Unbounded', 'Segoe UI', sans-serif",
  mono: "'{mono}', 'JetBrains Mono', 'Cascadia Mono', Consolas, ui-monospace, monospace",
};

export function normalizeFontPreset(id) {
  return FONT_PRESETS.find((p) => p.id === id) || FALLBACK;
}

export function fontPresetStyle(id) {
  const preset = normalizeFontPreset(id);
  const fill = (stack) => stack
    .replace('{font}', preset.font)
    .replace('{display}', preset.display)
    .replace('{mono}', preset.mono);
  return {
    '--font': fill(STACKS.interface),
    '--display': fill(STACKS.display),
    '--mono': fill(STACKS.mono),
  };
}

export function fontPresetName(id) {
  return normalizeFontPreset(id).id;
}
