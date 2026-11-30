package com.reunivo.tag;

import com.reunivo.common.ApiException;
import com.reunivo.common.ErrorCode;
import com.reunivo.common.Validators;
import com.reunivo.user.Role;
import com.reunivo.user.User;
import java.time.Instant;
import java.time.Year;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * All the tag rules. The methods that change a tag are synchronized so two people can't activate the same tag
 * at once. With a real database, do the same job with a transaction or an optimistic-lock column.
 */
@Service
public class TagService {

    static final Set<String> CATEGORIES = Set.of("Keys", "Wallet", "Bag", "Phone", "Laptop", "Luggage", "Pet", "Other");
    static final Set<String> SIZES = Set.of("small", "large");
    static final int NAME_MAX = 60;
    static final int NOTE_MAX = 500;
    static final int MAX_EVENTS = 200;
    static final int MAX_BATCH = 48;
    private static final int PLACE_MAX = 120;
    private static final int FINDER_MAX = 40;
    private static final int EVENT_TEXT_MAX = 1000;

    /** What the browser sends when describing an item. */
    public record ItemInput(String name, String category, String note) {
    }

    /** What a finder page reports: a "scan" or a "message". */
    public record EventInput(String type, String place, String finder, String text) {
    }

    private final TagRepository tags;

    public TagService(TagRepository tags) {
        this.tags = tags;
    }

    // ---- reading -------------------------------------------------------------------------------------------

    /** The tags a person may see: admins see all, users see their own, visitors see none. */
    public List<Tag> visibleTo(Optional<User> user) {
        if (user.isEmpty()) {
            return List.of();
        }
        return user.get().role() == Role.ADMIN ? tags.findAll() : tags.findByOwnerId(user.get().id());
    }

    /** The tag with this code, or 404 TAG_NOT_FOUND (also for a malformed code). */
    public Tag get(String code) {
        if (!Validators.isTagCode(code)) {
            throw new ApiException(ErrorCode.TAG_NOT_FOUND);
        }
        return tags.findByCode(code).orElseThrow(() -> new ApiException(ErrorCode.TAG_NOT_FOUND));
    }

    /** Lookup used when activating: the owner and admins see everything, anyone else only whether the tag is free. */
    public Tag lookup(String code, User user) {
        Tag tag = get(code);
        boolean allowed = user.role() == Role.ADMIN || user.id().equals(tag.ownerId());
        return allowed ? tag : tag.summary();
    }

    // ---- changing ------------------------------------------------------------------------------------------

    /** A normal user links an unassigned tag to themselves. 409 TAG_ALREADY_LINKED if it already has an owner. */
    public synchronized Tag activate(String code, User user, ItemInput input) {
        if (user.role() != Role.USER) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        TagItem item = cleanItem(input);
        Tag tag = get(code);
        if (!Tag.UNASSIGNED.equals(tag.status())) {
            throw new ApiException(ErrorCode.TAG_ALREADY_LINKED);
        }
        return tags.save(tag.activated(user.id(), item, Instant.now().toString()));
    }

    /** The owner changes what the tag protects, to reuse it for something else. */
    public synchronized Tag update(String code, User user, ItemInput input) {
        Tag tag = get(code);
        if (!tag.isActive()) {
            throw new ApiException(ErrorCode.TAG_NOT_ACTIVE);
        }
        if (!user.id().equals(tag.ownerId())) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        return tags.save(tag.withItem(cleanItem(input)));
    }

    /**
     * Records a finder's scan or message on an active tag. A tag that doesn't exist or isn't active is ignored
     * silently, so this public endpoint can't be used to find out which codes exist.
     */
    public synchronized void addEvent(String code, EventInput input) {
        String type = input == null ? null : input.type();
        if (!"scan".equals(type) && !"message".equals(type)) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        String text = input.text() == null ? null : Validators.truncate(Validators.clean(input.text()), EVENT_TEXT_MAX);
        if ("message".equals(type) && (text == null || text.isEmpty())) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        Optional<Tag> found = Validators.isTagCode(code) ? tags.findByCode(code) : Optional.empty();
        if (found.isEmpty() || !found.get().isActive()) {
            return;
        }
        String place = Validators.truncate(Validators.clean(input.place()), PLACE_MAX);
        String finder = "message".equals(type) ? Validators.truncate(Validators.clean(input.finder()), FINDER_MAX) : null;
        TagEvent event = new TagEvent(type, Instant.now().toString(), place, finder, "message".equals(type) ? text : null);
        tags.save(found.get().withEvent(event, MAX_EVENTS));
    }

    /** Admin prints a batch: the next codes in the sequence, all unassigned. */
    public synchronized List<Tag> generate(String size, int count) {
        if (!SIZES.contains(size) || count < 1 || count > MAX_BATCH) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        long last = tags.findAll().stream().mapToLong(t -> Long.parseLong(t.code().substring(3))).max().orElse(0);
        String batch = "B-" + Year.now().getValue() + "-" + String.format("%04d", System.currentTimeMillis() % 10_000);
        List<Tag> created = new ArrayList<>();
        for (int i = 1; i <= count; i++) {
            String code = "RV-" + String.format("%09d", last + i);
            created.add(tags.save(new Tag(code, size, Tag.UNASSIGNED, null, batch, null, null, List.of())));
        }
        return created;
    }

    // ---- helpers -------------------------------------------------------------------------------------------

    /** Cleans what the browser sent. A missing name is an error; a bad category becomes "Other". */
    private static TagItem cleanItem(ItemInput input) {
        if (input == null) {
            throw new ApiException(ErrorCode.INVALID_ITEM_NAME);
        }
        String name = Validators.truncate(Validators.clean(input.name()), NAME_MAX);
        if (name.isEmpty()) {
            throw new ApiException(ErrorCode.INVALID_ITEM_NAME);
        }
        String category = CATEGORIES.contains(input.category()) ? input.category() : "Other";
        String note = Validators.truncate(Validators.clean(input.note()), NOTE_MAX);
        return new TagItem(name, category, note);
    }
}
