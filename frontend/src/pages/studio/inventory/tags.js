import i18n from '../../../i18n';
import { designKey, qrFaceOf } from '../../../constants/products';

// Small helpers for showing a tag (one generated code) in QR Inventory.

// Who or what the code is for: the owner's item, else the item the admin assigned, else null.
export const assignedText = (tag) => (tag.item ? i18n.t('studio.inventory.owner', { name: tag.item.name }) : tag.assignment?.item ?? null);

// A code nobody has linked to an item yet (Inactive or Ready). Only these can be deleted.
export const unclaimed = (tag) => tag.status !== 'active' && !tag.ownerId;

// The admin's saved layout for one face of this tag (its QR face unless another is given).
export const savedFace = (design, tag, face = qrFaceOf(tag.size)) => design[designKey(tag.size)]?.[face];

// When the code was last scanned, or undefined.
export const lastScanAt = (tag) => tag.events?.find((e) => e.type === 'scan')?.at;
