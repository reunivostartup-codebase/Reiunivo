import i18n from '../../../i18n';
import { ASSIGN_CONTEXT_LABELS, designKey, qrFaceOf } from '../../../constants/products';

// Small helpers for showing a tag (one generated code) in QR Inventory.

// Who or what the code is for: the owner's item, else the item the admin assigned (with its Admin Test / End User
// context, when it has one), else null.
export function assignedText(tag) {
  if (tag.item) return i18n.t('studio.inventory.owner', { name: tag.item.name });
  const a = tag.assignment;
  if (!a?.item) return null;
  return a.context ? i18n.t('studio.inventory.assignedWithContext', { item: a.item, context: ASSIGN_CONTEXT_LABELS[a.context] }) : a.item;
}

// A code nobody has linked to an item yet (Inactive or Ready). Only these can be deleted.
export const unclaimed = (tag) => tag.status !== 'active' && !tag.ownerId;

// The admin's saved layout for one face of this tag (its QR face unless another is given).
export const savedFace = (design, tag, face = qrFaceOf(tag.size)) => design[designKey(tag.size)]?.[face];

// When the code was last scanned, or undefined.
export const lastScanAt = (tag) => tag.events?.find((e) => e.type === 'scan')?.at;
