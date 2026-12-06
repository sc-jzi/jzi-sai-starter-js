/**
 * The sections a model one-sheet can show (client-safe: no server imports, so the toolbar and the product page button can
 * use it). `?pages=` picks some; any other value is ignored and none given means all.
 */
export const ONE_SHEET_SECTIONS = ['specs', 'features', 'attachments', 'pricing'] as const;
export type OneSheetSection = (typeof ONE_SHEET_SECTIONS)[number];

export const parseSections = (raw: string | string[] | undefined): OneSheetSection[] => {
  const asked = `${Array.isArray(raw) ? raw.join(',') : raw ?? ''}`
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is OneSheetSection => (ONE_SHEET_SECTIONS as readonly string[]).includes(s));
  return asked.length ? ONE_SHEET_SECTIONS.filter((s) => asked.includes(s)) : [...ONE_SHEET_SECTIONS];
};
