package com.reunivo.tag;

import java.time.Instant;
import java.util.List;

/**
 * A printed QR tag.
 * code:   "RV-" plus 9 digits, for example RV-000000001
 * size:   "small" or "large"
 * status: "unassigned" (printed, nobody has linked it) or "active" (linked to an owner and an item)
 * A record is a simple read-only data holder: to change a tag we run SQL, then load it again.
 */
public record Tag(
        String code,
        String size,
        String status,
        String ownerId,
        String batch,
        Instant activatedAt,
        TagItem item,
        List<TagEvent> events) {

    public static final String UNASSIGNED = "unassigned";
    public static final String ACTIVE = "active";

    public boolean isActive() {
        return ACTIVE.equals(status);
    }

    /** The same tag with its list of events filled in. */
    public Tag withEvents(List<TagEvent> newEvents) {
        return new Tag(code, size, status, ownerId, batch, activatedAt, item, newEvents);
    }

    /** What any logged-in person may see about a tag that is not theirs: just whether it is free. */
    public Tag summary() {
        return new Tag(code, size, status, null, null, null, null, List.of());
    }

    /**
     * What a stranger sees on the public finder page: the item and note of an active tag.
     * Never the history or the batch. The owner id is shown only to the owner, so that the owner
     * previewing their own tag is not counted as a scan.
     */
    public Tag publicView(boolean viewerIsOwner) {
        return new Tag(code, size, status, viewerIsOwner ? ownerId : null, null, null, isActive() ? item : null, List.of());
    }
}
