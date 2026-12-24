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
};

export const SHEETS = {
  A4: { label: i18n.t('finder.sheets.a4'), w: 210, h: 297 },
  A3: { label: i18n.t('finder.sheets.a3'), w: 297, h: 420 },
  Letter: { label: i18n.t('finder.sheets.letter'), w: 215.9, h: 279.4 },
  SRA3: { label: i18n.t('finder.sheets.sra3'), w: 320, h: 450 },
};

// Saved Design Studio overrides: { [product]: { [face]: { [element]: { x, y, s, on } } } }, as fractions of the face.
export const DESIGN_DEFAULTS = {};

export const SAMPLE_TAG = { code: 'RV-000000000', shortCode: 'K7M2QXP', shortUrl: 'is.gd/k7m2q' };

// The finder's ready-made message with the item name filled in.
export const fillTemplate = (template, item) => String(template).replaceAll('{item}', item);
