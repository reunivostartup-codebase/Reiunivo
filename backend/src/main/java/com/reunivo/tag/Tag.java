package com.reunivo.tag;

import java.time.Instant;
import java.util.List;

/**
 * A printed QR tag.
 * code:       "RV-" plus 9 digits, the record id, for example RV-000000001
 * shortCode:  7 characters printed as RV-XXXXXXX under the QR. The QR holds <site>/s/XXXXXXX
 * size:       product and size key, for example sticker-square-2.5, bagtag-card, keychain-3
 * status:     "inactive" (generated, an admin has not activated it), "unassigned" (ready to be claimed)
 *             or "active" (linked to an owner and an item)
 * assignment: what an admin assigned the code to before it ships, or null
 */
public record Tag(
        String code,
        String shortCode,
        String size,
        String status,
        String ownerId,
        String batch,
        Instant activatedAt,
        TagItem item,
        Assignment assignment,
        List<TagEvent> events) {

    public static final String INACTIVE = "inactive";
    public static final String UNASSIGNED = "unassigned";
    public static final String ACTIVE = "active";

    /** context is "admin_test" or "end_user". */
    public record Assignment(String item, String context) {
    }

    public boolean isActive() {
        return ACTIVE.equals(status);
    }

    public Tag withEvents(List<TagEvent> newEvents) {
        return new Tag(code, shortCode, size, status, ownerId, batch, activatedAt, item, assignment, newEvents);
    }

    /** What any logged-in person may see about a tag that is not theirs: whether it is free, and its size. */
    public Tag summary() {
        return new Tag(code, shortCode, size, status, null, null, null, null, assignment, List.of());
    }

    /**
     * What a stranger sees on the public finder page: the item and note of an active tag.
     * Never the history, the batch or the assignment. The owner id is shown only to the owner, so that the owner
     * previewing their own tag is not counted as a scan.
     */
    public Tag publicView(boolean viewerIsOwner) {
        return new Tag(code, null, size, status, viewerIsOwner ? ownerId : null, null, null, isActive() ? item : null, null, List.of());
    }
}
