// Default Print Studio settings. Admins change them in the studio (Lost & Found, Design Studio, Print Setup);
// saved values are merged over these.
// The texts live in src/i18n/reunivo.json (finder.defaults.*, finder.sheets.*).
import i18n from '../i18n';

export const LOSTFOUND_DEFAULTS = {
  thankTitle: i18n.t('finder.defaults.thankTitle'),
  thankText: i18n.t('finder.defaults.thankText'),
  alertMessage: i18n.t('finder.defaults.alertMessage'),
  graphic: '💛', // the emoji above the finder's thank-you, also printable on the bag tag
  graphicImage: '', // an uploaded image (data URL) replaces the emoji
  // Lost & Found tab: how the QR, alert message and graphic stack on the bag tag back, in millimetres.
  qrSize: 30,
  gapQrMessage: 3,
  messageSize: 2.6,
  gapMessageGraphic: 3,
  graphicSize: 10,
  // Scripted owner-side messages shown to the finder, one after another, until the finder writes.
  starters: [
    i18n.t('finder.defaults.starter1'),
    i18n.t('finder.defaults.starter2'),
    i18n.t('finder.defaults.starter3'),
    i18n.t('finder.defaults.starter4'),
  ],
  starterDelaySec: 2,
  // The finder's ready-made message. {item} becomes the item name.
  finderTemplate: i18n.t('finder.defaults.finderTemplate'),
};

export const PRINT_DEFAULTS = {
  sheet: 'A4',
  orientation: 'portrait',
  margin: 10, // mm, most office printers can't print closer than 5 mm to the edge
  gap: 3, // mm between items
  bleed: 0, // mm of extra artwork outside the cut line
  cutLines: true,
  customW: 210, // mm, used only when sheet === 'Custom'
  customH: 297,
  customUnit: 'mm', // 'mm' | 'in', the unit the custom width/height are entered and shown in
  gridDivisions: 0, // print canvas grid lines (layout guides only, never printed); 0 = off
  rulerUnit: 'mm', // 'cm' | 'mm' | 'in'
};

// Print History / drafts (Print Setup): one saved print job per entry, most recent first.
export const PRINT_JOBS_DEFAULTS = { drafts: [] };

export const SHEETS = {
  A4: { label: i18n.t('finder.sheets.a4'), w: 210, h: 297 },
  A3: { label: i18n.t('finder.sheets.a3'), w: 297, h: 420 },
  A5: { label: i18n.t('finder.sheets.a5'), w: 148, h: 210 },
  A6: { label: i18n.t('finder.sheets.a6'), w: 105, h: 148 },
  B4: { label: i18n.t('finder.sheets.b4'), w: 250, h: 353 },
  B5: { label: i18n.t('finder.sheets.b5'), w: 176, h: 250 },
  Letter: { label: i18n.t('finder.sheets.letter'), w: 215.9, h: 279.4 },
  SRA3: { label: i18n.t('finder.sheets.sra3'), w: 320, h: 450 },
  A3Plus: { label: i18n.t('finder.sheets.a3plus'), w: 329, h: 483 },
  Legal: { label: i18n.t('finder.sheets.legal'), w: 215.9, h: 355.6 },
  Tabloid: { label: i18n.t('finder.sheets.tabloid'), w: 279.4, h: 431.8 },
  Photo4x6: { label: i18n.t('finder.sheets.photo4x6'), w: 101.6, h: 152.4 },
  Photo5x7: { label: i18n.t('finder.sheets.photo5x7'), w: 127, h: 177.8 },
};

// Saved Design Studio overrides: { [product]: { [face]: { [element]: { x, y, s, on } } } }, as fractions of the face.
export const DESIGN_DEFAULTS = {};

export const SAMPLE_TAG = { code: 'RV-000000000', shortCode: 'K7M2QXP', shortUrl: 'x.gd/k7m2qx' };

// The finder's ready-made message with the item name filled in.
export const fillTemplate = (template, item) => String(template).replaceAll('{item}', item);
