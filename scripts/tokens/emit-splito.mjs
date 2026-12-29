import { GENERATED_NOTE, rgba } from './model.mjs';

const PREFIX = 'app.splito.';

/**
 * A colour the way Splito's palette has always written it: `#RRGGBB`,
 * `transparent`, or `rgba(r,g,b,a)` with no spaces. Keeping the strings
 * identical means adopting this file changes nothing on screen.
 */
function splitoColour(value) {
  const { hex, channels, alpha } = rgba(value);
  if (alpha === 1) return hex;
  if (alpha === 0) return 'transparent';
  return `rgba(${channels.join(',')},${alpha})`;
}

/** A shadow (one layer or several) as a React Native `boxShadow` string. */
function splitoShadow(value) {
  return [value]
    .flat()
    .map((layer) =>
      [layer.offsetX, layer.offsetY, layer.blur, layer.spread]
        .map((length, index) => (length.value === 0 && index !== 2 ? '0' : `${length.value}px`))
        .filter((part, index) => index < 3 || part !== '0')
        .concat(splitoColour(layer.color))
        .join(' '),
    )
    .join(', ');
}

/** A generated colour (`{r, g, b, a}`, 0 to 1) as a token-file value. */
const generatedValue = ({ r, g, b, a }) => ({ colorSpace: 'srgb', components: [r, g, b], alpha: a });

/** The hand-set tokens `splito.ts` carries: the ones it reads that its palette doesn't replace. */
export function splitoTokens(tokens, roleKeys) {
  const read = ['color.', 'shadow.', 'opacity.disabled', 'font.family'].map((path) => PREFIX + path);
  return tokens
    .filter((token) => read.some((path) => token.path.startsWith(path)))
    .filter((token) => !(token.path.split('.').at(-1) in roleKeys));
}

function palette(tokens, mode, generated, roleKeys) {
  const fromRoles = Object.entries(roleKeys).map(
    ([name, role]) => `  ${name}: ${JSON.stringify(splitoColour(generatedValue(generated[role][mode])))},`,
  );
  const handSet = splitoTokens(tokens, roleKeys)
    .filter((token) => token.path.startsWith(`${PREFIX}color.`) || token.path.startsWith(`${PREFIX}shadow.`))
    .map((token) => {
      const name = token.path.split('.').at(-1);
      const value = token.type === 'color' ? splitoColour(token.modes[mode]) : splitoShadow(token.modes?.[mode] ?? token.value);
      return `  ${name}: ${JSON.stringify(value)},`;
    });
  return [...fromRoles, ...handSet].join('\n');
}

/**
 * Splito's palette in the shape its theme reads: a light and a dark palette
 * keyed exactly like `apps/mobile/src/theme/palette.ts`, plus the disabled
 * opacity and the font family. Keys in `roleKeys` come from Splito's generated
 * palette (`app.splito.palette`); the rest are hand-set in `app.splito.color`
 * and `app.splito.shadow`. Only Splito uses this file.
 */
export function splitoFile(tokens, generated, roleKeys) {
  const value = (path) => tokens.find((token) => token.path === `${PREFIX}${path}`).value;
  return `// ${GENERATED_NOTE}
// Splito's palette (app.splito in tokens.json): mapped keys from its generated palette, the rest hand-set. Copy into apps/mobile/src/theme/.

export const lightPalette = {
${palette(tokens, 'light', generated, roleKeys)}
} as const;

export const darkPalette = {
${palette(tokens, 'dark', generated, roleKeys)}
} as const satisfies Record<keyof typeof lightPalette, string>;

export type PaletteName = keyof typeof lightPalette;

/** How far a control fades while it can't be used. */
export const disabledOpacity = ${value('opacity.disabled')};

export const fontFamily = ${JSON.stringify(value('font.family'))};
`;
}
