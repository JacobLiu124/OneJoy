/** Reading comfort settings kept in this browser: text size and a collapsed sidebar. */

export const TEXT_SIZES = [100, 115, 130, 150] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

export const TEXT_SIZE_KEY = "text-size";
export const RAIL_KEY = "rail";

/** A stored text size, or 100% for anything that isn't one of the steps. */
export function readTextSize(stored: string | null): TextSize {
  const n = Number(stored);
  return (TEXT_SIZES as readonly number[]).includes(n) ? (n as TextSize) : 100;
}

/** A− and A+: one step down or up, stopping at 100% and 150%. */
export function stepTextSize(size: TextSize, direction: -1 | 1): TextSize {
  const i = TEXT_SIZES.indexOf(size);
  return TEXT_SIZES[Math.min(TEXT_SIZES.length - 1, Math.max(0, i + direction))];
}

/**
 * Applies both before first paint (inlined in the root layout next to the theme script), so the page
 * never flashes at the wrong size or width.
 */
export const displayScript = `(function(){try{var d=document.documentElement,s=localStorage.getItem('${TEXT_SIZE_KEY}');if(['115','130','150'].indexOf(s)>-1)d.dataset.text=s;if(localStorage.getItem('${RAIL_KEY}')==='collapsed')d.dataset.rail='collapsed'}catch(e){}})()`;
