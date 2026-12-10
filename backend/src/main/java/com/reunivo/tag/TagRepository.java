package com.reunivo.tag;

import com.reunivo.common.Db;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Reads and writes the "tags", "tag_events" and "tag_counter" tables. No business rules here, only SQL. */
@Repository
public class TagRepository {

    private static final int MAX_EVENTS_PER_TAG = 200;

    private static final String TAG_COLUMNS = "code, short_code, size, product, status, ready, owner_id, batch, activated_at, "
            + "item_name, item_category, item_note, assigned_item, assign_context";
    private static final String EVENT_COLUMNS = "tag_code, type, place, finder, text, created_at";

    /** Tags made before sizes existed only have "small" or "large". */
    static String productOf(String product, String legacySize) {
        if (product != null) {
            return product;
        }
        return "large".equals(legacySize) ? "sticker-square-3" : "sticker-square-2";
    }

    /** The old "size" column only allows small or large: small for up to 2.5 cm, large above. */
    static String legacySizeOf(String product) {
        String[] parts = product.split("-");
        try {
            return Double.parseDouble(parts[parts.length - 1]) <= 2.5 ? "small" : "large";
        } catch (NumberFormatException e) {
            return "large"; // bagtag-card
        }
    }

    /** Turns one "tags" row into a Tag (its events are added later). */
    private static final RowMapper<Tag> TO_TAG = (row, rowNumber) -> {
        String itemName = row.getString("item_name");
        TagItem item = itemName == null ? null : new TagItem(itemName, row.getString("item_category"), row.getString("item_note"));
        String assignedItem = row.getString("assigned_item");
        Tag.Assignment assignment = assignedItem == null ? null : new Tag.Assignment(assignedItem, row.getString("assign_context"));
        String status = row.getString("status");
        if (Tag.UNASSIGNED.equals(status) && !row.getBoolean("ready")) {
            status = Tag.INACTIVE;
        }
        return new Tag(
                row.getString("code"),
                row.getString("short_code"),
                productOf(row.getString("product"), row.getString("size")),
                status,
                row.getString("owner_id"),
                row.getString("batch"),
                Db.instant(row, "activated_at"),
                item,
                assignment,
                List.of());
    };

    /** An event together with the code of the tag it belongs to. */
    private record EventRow(String tagCode, TagEvent event) {
    }

    private static final RowMapper<EventRow> TO_EVENT_ROW = (row, rowNumber) -> new EventRow(
            row.getString("tag_code"),
            new TagEvent(row.getString("type"), Db.instant(row, "created_at"), row.getString("place"), row.getString("finder"), row.getString("text")));

    private final JdbcTemplate jdbc;

    public TagRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ---- reading ------------------------------------------------------------------------------------------

    /** Every tag, newest code first. */
    public List<Tag> findAll() {
        return find("");
    }

    public List<Tag> findByOwnerId(String ownerId) {
        return find("WHERE owner_id = ?", ownerId);
    }

    public Optional<Tag> findByCode(String code) {
        return find("WHERE code = ?", code).stream().findFirst();
    }

    /** The record code behind a printed short code. */
    public Optional<String> codeForShortCode(String shortCode) {
        return jdbc.queryForList("SELECT code FROM tags WHERE short_code = ?", String.class, shortCode).stream().findFirst();
    }

    public boolean shortCodeExists(String shortCode) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM tags WHERE short_code = ?", Integer.class, shortCode);
        return count != null && count > 0;
    }

    /** Codes of tags made before short codes existed. */
    public List<String> codesWithoutShortCode() {
        return jdbc.queryForList("SELECT code FROM tags WHERE short_code IS NULL", String.class);
    }

    /**
     * Loads tags, then loads their events with a second query, and joins them together in Java.
     * "where" is always one of the fixed texts above and never comes from a visitor, and the values go in
     * through "?" placeholders, so this is safe from SQL injection.
     */
    private List<Tag> find(String where, Object... values) {
        List<Tag> tags = jdbc.query("SELECT " + TAG_COLUMNS + " FROM tags " + where + " ORDER BY code DESC", TO_TAG, values);
        if (tags.isEmpty()) {
            return tags;
        }

        List<EventRow> rows = jdbc.query(
                "SELECT " + EVENT_COLUMNS + " FROM tag_events WHERE tag_code IN (SELECT code FROM tags " + where + ") "
                        + "ORDER BY created_at DESC, id DESC",
                TO_EVENT_ROW, values);
        Map<String, List<TagEvent>> eventsByTag = new HashMap<>();
        for (EventRow row : rows) {
            List<TagEvent> events = eventsByTag.computeIfAbsent(row.tagCode(), code -> new ArrayList<>());
            if (events.size() < MAX_EVENTS_PER_TAG) {
                events.add(row.event());
            }
        }
        return tags.stream().map(tag -> tag.withEvents(eventsByTag.getOrDefault(tag.code(), List.of()))).toList();
    }

    // ---- writing ------------------------------------------------------------------------------------------

    /** Adds a new tag. Events are added separately with addEvent. */
    public void insert(Tag tag) {
        TagItem item = tag.item();
        Tag.Assignment assignment = tag.assignment();
        boolean ready = !Tag.INACTIVE.equals(tag.status());
        String status = ready ? tag.status() : Tag.UNASSIGNED;
        jdbc.update(
                "INSERT INTO tags (" + TAG_COLUMNS + ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                tag.code(), tag.shortCode(), legacySizeOf(tag.size()), tag.size(), status, ready, tag.ownerId(), tag.batch(),
                Db.time(tag.activatedAt()),
                item == null ? null : item.name(),
                item == null ? null : item.category(),
                item == null ? null : item.note(),
                assignment == null ? null : assignment.item(),
                assignment == null ? null : assignment.context());
    }

    public void setShortCode(String code, String shortCode) {
        jdbc.update("UPDATE tags SET short_code = ? WHERE code = ? AND short_code IS NULL", shortCode, code);
    }

    /**
     * Links a ready, unassigned tag to an owner. Returns false if it was not free any more.
     * One UPDATE with the conditions in its WHERE is atomic: if two people try at the same moment,
     * the database lets exactly one of them win.
     */
    public boolean activate(String code, String ownerId, TagItem item, Instant at) {
        int changed = jdbc.update(
                "UPDATE tags SET status = 'active', owner_id = ?, activated_at = ?, item_name = ?, item_category = ?, item_note = ? "
                        + "WHERE code = ? AND status = 'unassigned' AND ready = TRUE",
                ownerId, Db.time(at), item.name(), item.category(), item.note(), code);
        return changed == 1;
    }

    /** Admin "Activate": generated codes become claimable. Returns how many changed. */
    public int markReady(List<String> codes) {
        if (codes.isEmpty()) {
            return 0;
        }
        String marks = String.join(", ", Collections.nCopies(codes.size(), "?"));
        return jdbc.update("UPDATE tags SET ready = TRUE WHERE ready = FALSE AND code IN (" + marks + ")", codes.toArray());
    }

    /** Admin assignment. Both null clears it. */
    public void assign(String code, String item, String context) {
        jdbc.update("UPDATE tags SET assigned_item = ?, assign_context = ? WHERE code = ?", item, context, code);
    }

    /** Changes the item of an active tag, but only if this person owns it. Returns false if nothing matched. */
    public boolean updateItem(String code, String ownerId, TagItem item) {
        int changed = jdbc.update(
                "UPDATE tags SET item_name = ?, item_category = ?, item_note = ? WHERE code = ? AND owner_id = ? AND status = 'active'",
                item.name(), item.category(), item.note(), code, ownerId);
        return changed == 1;
    }

    public void addEvent(String code, TagEvent event) {
        jdbc.update(
                "INSERT INTO tag_events (tag_code, type, place, finder, text, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                code, event.type(), event.place(), event.finder(), event.text(), Db.time(event.at()));
    }

    /**
     * Reserves the next "count" numbers and returns them as codes, for example RV-000000008.
     * Call it inside a transaction: the UPDATE locks the counter row until the transaction ends,
     * so nobody else can get the same numbers.
     */
    public List<String> reserveCodes(int count) {
        int changed = jdbc.update("UPDATE tag_counter SET last_number = last_number + ? WHERE id = 1", count);
        if (changed == 0) {
            // The counter row is missing (a database not created by V1): start after the highest code that exists.
            Long highest = jdbc.queryForObject(
                    "SELECT COALESCE(MAX(CAST(SUBSTRING(code, 4) AS BIGINT)), 0) FROM tags WHERE code LIKE 'RV-%'", Long.class);
            jdbc.update("INSERT INTO tag_counter (id, last_number) VALUES (1, ?)", highest + count);
        }
        Long last = jdbc.queryForObject("SELECT last_number FROM tag_counter WHERE id = 1", Long.class);
        List<String> codes = new ArrayList<>();
        for (long number = last - count + 1; number <= last; number++) {
            codes.add(String.format("RV-%09d", number));
        }
        return codes;
    }
}
