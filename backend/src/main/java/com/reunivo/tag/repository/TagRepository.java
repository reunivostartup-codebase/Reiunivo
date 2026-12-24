package com.reunivo.tag.repository;

import com.reunivo.common.util.Db;
import com.reunivo.tag.dto.BatchCount;
import com.reunivo.tag.entity.Tag;
import com.reunivo.tag.entity.TagEvent;
import com.reunivo.tag.entity.TagItem;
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

    private static final String TAG_COLUMNS = "code, short_code, size, product, status, owner_id, batch, activated_at, "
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
        // Inactive is stored as an unclaimed code that an admin has not activated yet (see V11).
        if (Tag.UNASSIGNED.equals(status) && !row.getBoolean("ready")) {
            status = Tag.INACTIVE;
        }
        return new Tag(
                row.getString("code"),
                row.getString("short_code"),
                row.getString("short_url"),
                productOf(row.getString("product"), row.getString("size")),
                status,
                row.getString("owner_id"),
                row.getString("batch"),
                Db.instant(row, "activated_at"),
                item,
                assignment,
                List.of(),
                Db.instant(row, "lost_since"));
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

    /**
     * "?, ?, ?" with one "?" per value, for an SQL IN (...) list. Only question marks are put into the SQL text;
     * the values themselves always go in as parameters, so this is safe from SQL injection.
     * Callers keep the list small (the service allows at most 500 codes).
     */
    private static String marks(int count) {
        return String.join(", ", Collections.nCopies(count, "?"));
    }

    // ---- reading ------------------------------------------------------------------------------------------

    /** Every tag, newest code first. */
    public List<Tag> findAll() {
        return find("");
    }

    /** The tags linked to this person, newest code first. */
    public List<Tag> findByOwnerId(String ownerId) {
        return find("WHERE owner_id = ?", ownerId);
    }

    /** The tag with this record code, with its events. */
    public Optional<Tag> findByCode(String code) {
        return find("WHERE code = ?", code).stream().findFirst();
    }

    /** The record code behind a printed short code. */
    public Optional<String> codeForShortCode(String shortCode) {
        return jdbc.queryForList("SELECT code FROM tags WHERE short_code = ?", String.class, shortCode).stream().findFirst();
    }

    /** Whether a tag already uses this short code. */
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
     * "where" is always built in this class and never comes from a visitor, and the values go in
     * through "?" placeholders, so this is safe from SQL injection.
     */
    private List<Tag> find(String where, Object... values) {
        List<Tag> tags = jdbc.query("SELECT " + TAG_COLUMNS + ", short_url, lost_since, ready FROM tags " + where + " ORDER BY code DESC", TO_TAG, values);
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

    /** Adds a new tag. Events are added separately with addEvent. An inactive tag is stored unassigned and not ready. */
    public void insert(Tag tag) {
        TagItem item = tag.item();
        Tag.Assignment assignment = tag.assignment();
        jdbc.update(
                "INSERT INTO tags (" + TAG_COLUMNS + ", ready) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                tag.code(), tag.shortCode(), legacySizeOf(tag.size()), tag.size(),
                tag.isInactive() ? Tag.UNASSIGNED : tag.status(), tag.ownerId(), tag.batch(),
                Db.time(tag.activatedAt()),
                item == null ? null : item.name(),
                item == null ? null : item.category(),
                item == null ? null : item.note(),
                assignment == null ? null : assignment.item(),
                assignment == null ? null : assignment.context(),
                !tag.isInactive());
    }

    /** Gives an old tag its short code (only if it has none yet). */
    public void setShortCode(String code, String shortCode) {
        jdbc.update("UPDATE tags SET short_code = ? WHERE code = ? AND short_code IS NULL", shortCode, code);
    }

    /** Up to "limit" tags (newest first) that have a short code but no short link yet: [code, short code] pairs. */
    public List<String[]> withoutShortUrl(int limit) {
        return jdbc.query("SELECT code, short_code FROM tags WHERE short_url IS NULL AND short_code IS NOT NULL ORDER BY code DESC LIMIT ?",
                (row, n) -> new String[] {row.getString("code"), row.getString("short_code")}, limit);
    }

    /** [short code, short link] of a tag (either may be null), or empty when the tag doesn't exist. */
    public Optional<String[]> shortLinkState(String code) {
        return jdbc.query("SELECT short_code, short_url FROM tags WHERE code = ?",
                (row, n) -> new String[] {row.getString("short_code"), row.getString("short_url")}, code).stream().findFirst();
    }

    /** Stores a tag's short link (only if it has none yet). */
    public void setShortUrl(String code, String shortUrl) {
        jdbc.update("UPDATE tags SET short_url = ? WHERE code = ? AND short_url IS NULL", shortUrl, code);
    }

    /**
     * Links a free (unassigned and activated by an admin) tag to an owner.
     * Returns false if it was not free any more, or not activated yet.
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

    /**
     * Deletes the codes that nobody has claimed (not active, no owner) and returns which ones went.
     * A linked tag is never deleted here, even if its code is in the list. Anything recorded for a deleted code
     * (scans, messages) goes with it. The tag counter is left alone, so a deleted number is never handed out again.
     * Call it inside a transaction: FOR UPDATE locks the chosen rows, so nobody can link one of them in the meantime
     * (that person waits, then gets TAG_ALREADY_LINKED), and the list returned is exactly what was deleted.
     */
    public List<String> deleteUnclaimed(List<String> codes) {
        if (codes.isEmpty()) {
            return List.of();
        }
        List<String> gone = jdbc.queryForList(
                "SELECT code FROM tags WHERE status <> 'active' AND owner_id IS NULL AND code IN (" + marks(codes.size()) + ") FOR UPDATE",
                String.class, codes.toArray());
        if (gone.isEmpty()) {
            return gone;
        }
        String goneMarks = marks(gone.size());
        Object[] args = gone.toArray();
        jdbc.update("DELETE FROM tag_events WHERE tag_code IN (" + goneMarks + ")", args);
        jdbc.update("DELETE FROM chat_messages WHERE tag_code IN (" + goneMarks + ")", args);
        jdbc.update("DELETE FROM tags WHERE status <> 'active' AND owner_id IS NULL AND code IN (" + goneMarks + ")", args);
        return gone;
    }

    /**
     * A deleted account's tags become free again (claimable, no owner, no item), and what was recorded on them
     * (scans, finder chats) is removed, since it belonged to that person. Call it inside a transaction.
     */
    public void releaseOwnedBy(String ownerId) {
        String owned = "SELECT code FROM tags WHERE owner_id = ?";
        jdbc.update("DELETE FROM tag_events WHERE tag_code IN (" + owned + ")", ownerId);
        jdbc.update("DELETE FROM chat_messages WHERE tag_code IN (" + owned + ")", ownerId);
        jdbc.update("UPDATE tags SET status = 'unassigned', owner_id = NULL, activated_at = NULL, item_name = NULL, "
                + "item_category = NULL, item_note = NULL, lost_since = NULL WHERE owner_id = ?", ownerId);
    }

    /** A deleted admin's generated codes stay, counted as "untracked" on the Team page. */
    public void forgetCreator(String userId) {
        jdbc.update("UPDATE tags SET created_by = NULL WHERE created_by = ?", userId);
    }

    /** Records which admin generated these codes. */
    public void setCreatedBy(List<String> codes, String userId) {
        if (codes.isEmpty()) {
            return;
        }
        List<Object> args = new ArrayList<>(codes.size() + 1);
        args.add(userId);
        args.addAll(codes);
        jdbc.update("UPDATE tags SET created_by = ? WHERE code IN (" + marks(codes.size()) + ")", args.toArray());
    }

    private static final String BATCH_COUNT_SQL =
            "SELECT created_by, batch, COUNT(*) AS codes, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS in_use FROM tags ";
    private static final RowMapper<BatchCount> TO_BATCH_COUNT = (row, n) ->
            new BatchCount(row.getString("created_by"), row.getString("batch"), row.getLong("codes"), row.getLong("in_use"));

    /** Every batch with a known creator, newest batch first. */
    public List<BatchCount> batchCounts() {
        return jdbc.query(BATCH_COUNT_SQL + "WHERE created_by IS NOT NULL GROUP BY created_by, batch ORDER BY batch DESC", TO_BATCH_COUNT);
    }

    /** The batches one admin generated, newest batch first. */
    public List<BatchCount> batchCountsBy(String createdBy) {
        return jdbc.query(BATCH_COUNT_SQL + "WHERE created_by = ? GROUP BY created_by, batch ORDER BY batch DESC", TO_BATCH_COUNT, createdBy);
    }

    /** Codes made before generators were recorded. */
    public long untrackedCount() {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM tags WHERE created_by IS NULL", Long.class);
        return n == null ? 0 : n;
    }

    /** Admin "Activate": the codes become claimable. Returns how many changed. Codes already claimable are left as they are. */
    public int markReady(List<String> codes) {
        if (codes.isEmpty()) {
            return 0;
        }
        return jdbc.update("UPDATE tags SET ready = TRUE WHERE ready = FALSE AND code IN (" + marks(codes.size()) + ")", codes.toArray());
    }

    /** Admin assignment: the item and its context (admin_test or end_user). null item clears both. */
    public void assign(String code, String item, String context) {
        jdbc.update("UPDATE tags SET assigned_item = ?, assign_context = ? WHERE code = ?", item, item == null ? null : context, code);
    }

    /** Changes the item of an active tag, but only if this person owns it. Returns false if nothing matched. */
    public boolean updateItem(String code, String ownerId, TagItem item) {
        int changed = jdbc.update(
                "UPDATE tags SET item_name = ?, item_category = ?, item_note = ? WHERE code = ? AND owner_id = ? AND status = 'active'",
                item.name(), item.category(), item.note(), code, ownerId);
        return changed == 1;
    }

    /** Marks an active tag's item lost (at = when) or safe again (at = null), but only for its owner. */
    public boolean setLost(String code, String ownerId, Instant at) {
        int changed = jdbc.update("UPDATE tags SET lost_since = ? WHERE code = ? AND owner_id = ? AND status = 'active'",
                Db.time(at), code, ownerId);
        return changed == 1;
    }

    /** Records a finder's scan or message on a tag. */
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
