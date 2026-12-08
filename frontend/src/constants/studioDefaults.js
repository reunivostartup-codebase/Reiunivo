// Default Print Studio settings. Admins change them in the studio; saved values are merged over these.

export const LOSTFOUND_DEFAULTS = {
  thankTitle: 'Thank you for being so kind!',
  thankText: 'You just helped something find its way home. The owner has been told their tag was scanned.',
  alertMessage: 'If found, please scan me. My owner is notified instantly.',
  graphic: '💛',
  graphicImage: '', // an uploaded image (data URL) replaces the emoji
  // Item preview spacing, in millimetres.
  qrSize: 30,
  gapQrMessage: 3,
  gapMessageGraphic: 3,
  graphicSize: 10,
  messageSize: 2.6,
  // Scripted owner-side messages shown to the finder, one after another, until the finder writes.
  starters: [
    'Hi! Thank you so much for scanning my tag. 🙏',
    'It means a lot that you stopped to help. Could you tell me where you found it?',
    'You can tap the ready-made message below to send me the details. Your number stays private.',
    "Is it somewhere safe right now? I can come and collect it, or we can pick a place that's easy for you.",
  ],
  starterDelaySec: 2,
  // The finder's ready-made message. {item} becomes the item name.
  finderTemplate: "Hi! I found your {item}. It's safe with me right now. Where would you like to collect it?",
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
  A4: { label: 'A4 (210 x 297 mm)', w: 210, h: 297 },
  A3: { label: 'A3 (297 x 420 mm)', w: 297, h: 420 },
  Letter: { label: 'US Letter (216 x 279 mm)', w: 215.9, h: 279.4 },
  SRA3: { label: 'SRA3 (320 x 450 mm)', w: 320, h: 450 },
};

// Saved Design Studio overrides: { [product]: { [face]: { [element]: { x, y, s, on } } } }, as fractions of the face.
export const DESIGN_DEFAULTS = {};

export const SAMPLE_TAG = { code: 'RV-000000000', shortCode: 'K7M2QXP' };

// The finder's ready-made message with the item name filled in.
export const fillTemplate = (template, item) => String(template).replaceAll('{item}', item);
