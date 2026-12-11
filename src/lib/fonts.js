// Curated type systems for the whole interface. All font files are local;
// switching a preset must never trigger an external network request.

export const FONT_PRESETS = [
  {
    id: 'terminal',
    font: 'Manrope',
    display: 'Unbounded',
    mono: 'JetBrains Mono',
    sample: 'Aa 123',
  },
  {
    id: 'inter',
    font: 'Inter',
    display: 'Inter',
    mono: 'JetBrains Mono',
    sample: 'Aa 123',
  },
  {
    id: 'grotesk',
    font: 'Space Grotesk',
    display: 'Unbounded',
    mono: 'JetBrains Mono',
    sample: 'Aa 123',
  },
  {
    id: 'orbitron',
    font: 'Manrope',
    display: 'Orbitron',
    mono: 'JetBrains Mono',
    sample: 'Aa 123',
  },
  {
    id: 'mono',
    font: 'JetBrains Mono',
    display: 'JetBrains Mono',
    mono: 'JetBrains Mono',
    sample: 'Aa 123',
  },
  {
    id: 'system',
    font: 'Segoe UI Variable Text',
    display: 'Bahnschrift',
    mono: 'Cascadia Mono',
    sample: 'Aa 123',
  },
];

const FALLBACK = FONT_PRESETS[0];

const STACKS = {
  interface: "'{font}', 'Manrope', 'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif",
  display: "'{display}', 'Unbounded', 'Bahnschrift', 'Segoe UI', sans-serif",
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
