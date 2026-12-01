package com.reunivo.tag;

import com.reunivo.common.Db;
import java.time.Instant;
import java.util.ArrayList;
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

    private static final String TAG_COLUMNS =
            "code, size, status, owner_id, batch, activated_at, item_name, item_category, item_note";
    private static final String EVENT_COLUMNS = "tag_code, type, place, finder, text, created_at";

    /** Turns one "tags" row into a Tag (its events are added later). */
    private static final RowMapper<Tag> TO_TAG = (row, rowNumber) -> {
        String itemName = row.getString("item_name");
        TagItem item = itemName == null ? null : new TagItem(itemName, row.getString("item_category"), row.getString("item_note"));
        return new Tag(
                row.getString("code"),
                row.getString("size"),
                row.getString("status"),
                row.getString("owner_id"),
                row.getString("batch"),
                Db.instant(row, "activated_at"),
                item,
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
        jdbc.update(
                "INSERT INTO tags (" + TAG_COLUMNS + ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                tag.code(), tag.size(), tag.status(), tag.ownerId(), tag.batch(), Db.time(tag.activatedAt()),
                item == null ? null : item.name(),
                item == null ? null : item.category(),
                item == null ? null : item.note());
    }

    /**
     * Links an unassigned tag to an owner. Returns false if the tag was not "unassigned" any more.
     * One UPDATE with "AND status = 'unassigned'" is atomic: if two people try at the same moment,
     * the database lets exactly one of them win.
     */
    public boolean activate(String code, String ownerId, TagItem item, Instant at) {
        int changed = jdbc.update(
                "UPDATE tags SET status = 'active', owner_id = ?, activated_at = ?, item_name = ?, item_category = ?, item_note = ? "
                        + "WHERE code = ? AND status = 'unassigned'",
                ownerId, Db.time(at), item.name(), item.category(), item.note(), code);
        return changed == 1;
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
        jdbc.update("UPDATE tag_counter SET last_number = last_number + ? WHERE id = 1", count);
        Long last = jdbc.queryForObject("SELECT last_number FROM tag_counter WHERE id = 1", Long.class);
        List<String> codes = new ArrayList<>();
        for (long number = last - count + 1; number <= last; number++) {
            codes.add(String.format("RV-%09d", number));
        }
        return codes;
    }
}
