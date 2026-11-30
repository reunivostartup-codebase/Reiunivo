package com.reunivo.tag;

import java.util.ArrayList;
import java.util.List;

/**
 * A printed QR tag. code is "RV-" + 9 digits. size is "small" or "large".
 * status is "unassigned" (printed, not linked yet) or "active" (linked to an owner and an item).
 * Immutable: every change returns a new Tag, which the service then saves.
 */
public record Tag(
        String code,
        String size,
        String status,
        String ownerId,
        String batch,
        String activatedAt,
        TagItem item,
        List<TagEvent> events) {

    public static final String UNASSIGNED = "unassigned";
    public static final String ACTIVE = "active";

    public boolean isActive() {
        return ACTIVE.equals(status);
    }

    /** Links the tag to an owner and an item. Starts with a clean history. */
    public Tag activated(String newOwnerId, TagItem newItem, String at) {
        return new Tag(code, size, ACTIVE, newOwnerId, batch, at, newItem, List.of());
    }

    /** Same tag, different item (reuse). */
    public Tag withItem(TagItem newItem) {
        return new Tag(code, size, status, ownerId, batch, activatedAt, newItem, events);
    }

    /** Puts a new event at the top of the history, keeping at most max events. */
    public Tag withEvent(TagEvent event, int max) {
        List<TagEvent> next = new ArrayList<>(events.size() + 1);
        next.add(event);
        next.addAll(events);
        return new Tag(code, size, status, ownerId, batch, activatedAt, item, List.copyOf(next.subList(0, Math.min(next.size(), max))));
    }

    /** For a logged-in user who is not the owner: just enough to see if the tag is free. */
    public Tag summary() {
        return new Tag(code, size, status, null, null, null, null, List.of());
    }

    /**
     * For the public finder page. Shows the item and note of an active tag, but never the history or the batch,
     * and the owner id only to the owner themselves (so their own preview doesn't count as a scan).
     */
    public Tag publicView(boolean viewerIsOwner) {
        return new Tag(code, size, status, viewerIsOwner ? ownerId : null, null, null, isActive() ? item : null, List.of());
    }
}
