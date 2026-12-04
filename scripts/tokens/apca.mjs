/**
 * APCA lightness contrast (Lc), the APCA-W3 0.0.98G-4g formula as published
 * by Myndex (github.com/Myndex/apca-w3, `APCAcontrast` and `sRGBtoY`). A small
 * copy instead of the `apca-w3` package: the palette build reports Lc for its
 * text pairs and needs nothing else from it. Reported, not gated: WCAG 2 stays
 * the floor.
 *
 * Lc is signed: positive for dark text on a light ground, negative for light
 * text on a dark ground. Read its size: body text aims for 75 or more,
 * secondary text for 60 or more.
 */
import { parse } from './colour.mjs';

const MAIN_TRC = 2.4;
const R_CO = 0.2126729;
const G_CO = 0.7151522;
const B_CO = 0.072175;
const NORM_BG = 0.56;
const NORM_TXT = 0.57;
const REV_TXT = 0.62;
const REV_BG = 0.65;
const BLK_THRS = 0.022;
const BLK_CLMP = 1.414;
const SCALE_BOW = 1.14;
const SCALE_WOB = 1.14;
const LO_BOW_OFFSET = 0.027;
const LO_WOB_OFFSET = 0.027;
const DELTA_Y_MIN = 0.0005;
const LO_CLIP = 0.1;
const PERCENT = 100;

/** APCA's screen luminance: a plain 2.4 power on each channel, not the sRGB curve. */
export function apcaY(colour) {
  const { r, g, b } = parse(colour);
  return R_CO * r ** MAIN_TRC + G_CO * g ** MAIN_TRC + B_CO * b ** MAIN_TRC;
}

/** Lc of `text` on `background`, both opaque. */
export function apcaContrast(text, background) {
  const soft = (y) => (y > BLK_THRS ? y : y + (BLK_THRS - y) ** BLK_CLMP);
  const txt = soft(apcaY(text));
  const bg = soft(apcaY(background));
  if (Math.abs(bg - txt) < DELTA_Y_MIN) return 0;
  if (bg > txt) {
    const sapc = (bg ** NORM_BG - txt ** NORM_TXT) * SCALE_BOW;
    return sapc < LO_CLIP ? 0 : (sapc - LO_BOW_OFFSET) * PERCENT;
  }
  const sapc = (bg ** REV_BG - txt ** REV_TXT) * SCALE_WOB;
  return sapc > -LO_CLIP ? 0 : (sapc + LO_WOB_OFFSET) * PERCENT;
}
