package com.reunivo.tag.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import java.time.Instant;
import java.util.List;

/**
 * A printed QR tag.
 * code:       "RV-" plus 9 digits, the record id, for example RV-000000001
 * shortCode:  7 characters, RV-XXXXXXX. The QR holds <site>/s/XXXXXXX
 * shortUrl:   the free short link printed under the QR, at most 11 characters (e.g. x.gd/k7m2qx), leading to
 *             <site>/s/XXXXXXX; null until ShortLinks has made it
 * size:       product and size key, for example sticker-square-2.5, bagtag-card, keychain-3
 * status:     "inactive" (generated, waiting for an admin to activate it), "unassigned" (activated: anyone can claim it)
 *             or "active" (linked to an owner and an item)
 * assignment: what an admin assigned the code to before it ships, and for whom (admin_test or end_user), or null
 * lostSince:  when the owner reported the item lost, or null while it is safe with them
 */
public record Tag(
        String code,
        String shortCode,
        String shortUrl,
        String size,
        String status,
        String ownerId,
        String batch,
        Instant activatedAt,
        TagItem item,
        Assignment assignment,
        List<TagEvent> events,
        Instant lostSince) {

    public static final String INACTIVE = "inactive";
    public static final String UNASSIGNED = "unassigned";
    public static final String ACTIVE = "active";

    /** Who an assignment is for: an admin's own test code, or a code going to an end user. */
    public static final java.util.Set<String> ASSIGN_CONTEXTS = java.util.Set.of("admin_test", "end_user");

    /**
     * The item an admin assigned the code to before it ships (pre-selected when a customer activates it), and the
     * context: admin_test or end_user. Assignments saved before the context came back have a null context.
     */
    public record Assignment(String item, String context) {
    }

    /** Linked to an owner and an item. */
    public boolean isActive() {
        return ACTIVE.equals(status);
    }

    /** Generated, but not activated by an admin yet: nobody can claim it. (Not sent to the browser: status says it.) */
    @JsonIgnore
    public boolean isInactive() {
        return INACTIVE.equals(status);
    }

    /** The owner has reported the item lost. */
    public boolean isLost() {
        return lostSince != null;
    }

    /** The same tag with this history. */
    public Tag withEvents(List<TagEvent> newEvents) {
        return new Tag(code, shortCode, shortUrl, size, status, ownerId, batch, activatedAt, item, assignment, newEvents, lostSince);
    }

    /** What any logged-in person may see about a tag that is not theirs: whether it is free, and its size. */
    public Tag summary() {
        return new Tag(code, shortCode, shortUrl, size, status, null, null, null, null, assignment, List.of(), null);
    }

    /**
     * What a stranger sees on the public finder page: the item and note of an active tag.
     * Never the history, the batch or the assignment. The owner id is shown only to the owner, so that the owner
     * previewing their own tag is not counted as a scan. lostSince is shown, so the finder knows the owner is looking for it.
     */
    public Tag publicView(boolean viewerIsOwner) {
        return new Tag(code, null, null, size, status, viewerIsOwner ? ownerId : null, null, null, isActive() ? item : null, null, List.of(), isActive() ? lostSince : null);
    }
}
