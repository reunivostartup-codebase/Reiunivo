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
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The rules for tags: who may see them, link them, change them, and print new ones.
 * A service decides what is allowed. The repository only runs the SQL.
 */
@Service
public class TagService {

    /** Phase 1 item categories. The old ones stay valid so items saved before still read correctly. */
    public static final List<String> CATEGORIES = List.of(
            "Mobile phones", "Earbuds", "Laptops", "Chargers and adapters", "Power banks", "Water bottles", "Backpacks",
            "Wallets", "Keys", "Suitcases", "Lunch boxes", "Headphones", "Tablets", "Travel pouches", "Cameras", "Diary",
            "Side Bag", "Purse", "Stationery Pouch", "Other");
    private static final Set<String> OLD_CATEGORIES = Set.of("Wallet", "Bag", "Phone", "Laptop", "Luggage", "Pet");
    /** Product and size keys. Must match frontend/src/constants/products.js. */
    private static final Pattern SIZE = Pattern.compile(
            "^(sticker-(square|circle)-(1|1\\.5|2|2\\.5|3|3\\.5|4)|bagtag-card|keychain-(1|1\\.5|2|2\\.5|3|3\\.5|4))$");
    private static final Set<String> CONTEXTS = Set.of("admin_test", "end_user");
    private static final int NAME_MAX = 60;
    private static final int NOTE_MAX = 500;
    private static final int PLACE_MAX = 120;
    private static final int FINDER_NAME_MAX = 40;
    private static final int EVENT_TEXT_MAX = 1000;
    private static final int MAX_BATCH = 500;

    /** What the browser sends when it describes an item. It is checked and cleaned before use. */
    public record ItemInput(String name, String category, String note) {
    }

    /** What a finder page reports: a "scan" or a "message". */
    public record EventInput(String type, String place, String finder, String text) {
    }

    /** One line of a batch: a product size and how many codes. */
    public record BatchLine(String size, int qty) {
    }

    private final TagRepository tags;
    private final ShortCodes shortCodes;

    public TagService(TagRepository tags, ShortCodes shortCodes) {
        this.tags = tags;
        this.shortCodes = shortCodes;
    }

    // ---- reading ------------------------------------------------------------------------------------------

    /** Admins see every tag, users see their own, visitors who are not logged in see none. */
    public List<Tag> visibleTo(Optional<User> user) {
        if (user.isEmpty()) {
            return List.of();
        }
        if (user.get().role() == Role.ADMIN) {
            return tags.findAll();
        }
        return tags.findByOwnerId(user.get().id());
    }

    /** The tag with this code. Throws TAG_NOT_FOUND if the code is malformed or doesn't exist. */
    public Tag get(String code) {
        if (!Validators.isTagCode(code)) {
            throw new ApiException(ErrorCode.TAG_NOT_FOUND);
        }
        return tags.findByCode(code).orElseThrow(() -> new ApiException(ErrorCode.TAG_NOT_FOUND));
    }

    /** The record code behind a printed short code, e.g. K7M2QXP (or RV-K7M2QXP). */
    public String resolveShortCode(String shortCode) {
        String value = shortCode == null ? "" : shortCode.trim().toUpperCase().replaceFirst("^RV-?", "");
        if (!ShortCodes.isValid(value)) {
            throw new ApiException(ErrorCode.TAG_NOT_FOUND);
        }
        return tags.codeForShortCode(value).orElseThrow(() -> new ApiException(ErrorCode.TAG_NOT_FOUND));
    }

    /** Used when activating: the owner and admins see everything, anyone else only whether the tag is free. */
    public Tag lookup(String code, User user) {
        Tag tag = get(code);
        boolean maySeeAll = user.role() == Role.ADMIN || user.id().equals(tag.ownerId());
        return maySeeAll ? tag : tag.summary();
    }

    // ---- changing -----------------------------------------------------------------------------------------

    /** A normal user links a free tag to themselves. */
    public Tag activate(String code, User user, ItemInput input) {
        if (user.role() != Role.USER) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        TagItem item = cleanItem(input);
        if (Tag.INACTIVE.equals(get(code).status())) {
            throw new ApiException(ErrorCode.TAG_INACTIVE);
        }

        boolean linked = tags.activate(code, user.id(), item, Instant.now());
        if (!linked) {
            throw new ApiException(ErrorCode.TAG_ALREADY_LINKED); // somebody linked it first
        }
        return get(code);
    }

    /** The owner changes what the tag protects, so the tag can be reused for something else. */
    public Tag update(String code, User user, ItemInput input) {
        Tag tag = get(code);
        if (!tag.isActive()) {
            throw new ApiException(ErrorCode.TAG_NOT_ACTIVE);
        }
        if (!user.id().equals(tag.ownerId())) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        tags.updateItem(code, user.id(), cleanItem(input));
        return get(code);
    }

    /**
     * Saves a finder's scan or message on a linked tag. A tag that doesn't exist or isn't linked is ignored
     * quietly, so nobody can use this public call to find out which codes exist.
     */
    public void addEvent(String code, EventInput input) {
        String type = input == null ? null : input.type();
        if (!"scan".equals(type) && !"message".equals(type)) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        boolean isMessage = "message".equals(type);
        String text = Validators.truncate(Validators.clean(input.text()), EVENT_TEXT_MAX);
        if (isMessage && text.isEmpty()) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }

        if (!Validators.isTagCode(code)) {
            return;
        }
        Optional<Tag> tag = tags.findByCode(code);
        if (tag.isEmpty() || !tag.get().isActive()) {
            return;
        }

        String place = Validators.truncate(Validators.clean(input.place()), PLACE_MAX);
        String finder = isMessage ? Validators.truncate(Validators.clean(input.finder()), FINDER_NAME_MAX) : null;
        tags.addEvent(code, new TagEvent(type, Instant.now(), place, finder, isMessage ? text : null));
    }

    /**
     * An admin generates a batch that can mix products and sizes. Every code starts inactive and gets its own short code.
     * @Transactional makes the whole method one unit: either all tags are created or none.
     */
    @Transactional
    public List<Tag> generate(List<BatchLine> lines) {
        if (lines == null || lines.isEmpty()) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        int total = 0;
        for (BatchLine line : lines) {
            if (line == null || line.size() == null || !SIZE.matcher(line.size()).matches() || line.qty() < 1) {
                throw new ApiException(ErrorCode.INVALID_REQUEST);
            }
            total += line.qty();
        }
        if (total > MAX_BATCH) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        String batch = "B-" + Year.now().getValue() + "-" + String.format("%04d", System.currentTimeMillis() % 10_000);

        List<String> codes = tags.reserveCodes(total);
        List<Tag> created = new ArrayList<>();
        int next = 0;
        for (BatchLine line : lines) {
            for (int i = 0; i < line.qty(); i++) {
                Tag tag = new Tag(codes.get(next++), shortCodes.next(), line.size(), Tag.INACTIVE, null, batch, null, null, null, List.of());
                tags.insert(tag);
                created.add(tag);
            }
        }
        return created;
    }

    /** Admin "Activate": the codes can now be claimed and scanned. Returns the tags as they are now. */
    @Transactional
    public List<Tag> markReady(List<String> codes) {
        if (codes == null || codes.isEmpty() || codes.size() > MAX_BATCH || !codes.stream().allMatch(Validators::isTagCode)) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        tags.markReady(codes);
        return codes.stream().map(tags::findByCode).flatMap(Optional::stream).toList();
    }

    /** Admin "Assign to Item": assign=false clears it, otherwise an item name and a context are required. */
    public Tag assign(String code, boolean assign, String item, String context) {
        get(code);
        if (!assign) {
            tags.assign(code, null, null);
            return get(code);
        }
        String name = Validators.truncate(Validators.clean(item), NAME_MAX);
        if (name.isEmpty()) {
            throw new ApiException(ErrorCode.INVALID_ITEM_NAME);
        }
        if (!CONTEXTS.contains(context)) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        tags.assign(code, name, context);
        return get(code);
    }

    // ---- helpers ------------------------------------------------------------------------------------------

    /** Checks and cleans an item from the browser. No name is an error. An unknown category becomes "Other". */
    private static TagItem cleanItem(ItemInput input) {
        if (input == null) {
            throw new ApiException(ErrorCode.INVALID_ITEM_NAME);
        }
        String name = Validators.truncate(Validators.clean(input.name()), NAME_MAX);
        if (name.isEmpty()) {
            throw new ApiException(ErrorCode.INVALID_ITEM_NAME);
        }
        String category = CATEGORIES.contains(input.category()) || OLD_CATEGORIES.contains(input.category()) ? input.category() : "Other";
        String note = Validators.truncate(Validators.clean(input.note()), NOTE_MAX);
        return new TagItem(name, category, note);
    }
}
