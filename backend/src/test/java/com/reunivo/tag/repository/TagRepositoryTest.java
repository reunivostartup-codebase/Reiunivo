package com.reunivo.tag.repository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.reunivo.common.exception.ApiException;
import com.reunivo.tag.dto.BatchCount;
import com.reunivo.tag.dto.BatchLine;
import com.reunivo.tag.entity.Tag;
import com.reunivo.tag.entity.TagEvent;
import com.reunivo.tag.entity.TagItem;
import com.reunivo.tag.service.TagService;
import com.reunivo.tag.serviceimpl.ShortCodes;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/** Tests the SQL itself, without HTTP. Uses the in-memory database from the "local" profile. */
@SpringBootTest
@ActiveProfiles("local")
class TagRepositoryTest {

    @Autowired
    TagRepository tags;

    @Autowired
    TagService tagService;

    @Autowired
    org.springframework.jdbc.core.JdbcTemplate jdbc;

    /** Generates a batch with no recorded creator. */
    private List<Tag> generate(List<BatchLine> lines) {
        return tagService.generate(lines, null);
    }

    /** Makes a brand-new unassigned tag and returns its code. */
    private String newFreeTag() {
        String code = tags.reserveCodes(1).get(0);
        tags.insert(new Tag(code, null, "sticker-square-2", Tag.UNASSIGNED, null, "B-TEST", null, null, null, List.of(), null));
        return code;
    }

    @Test
    void reservedCodesAreInASequenceAndNeverRepeat() {
        List<String> first = tags.reserveCodes(3);
        List<String> second = tags.reserveCodes(2);

        assertEquals(3, first.size());
        assertTrue(first.get(0).matches("RV-\\d{9}"));
        long lastOfFirst = Long.parseLong(first.get(2).substring(3));
        assertEquals(lastOfFirst + 1, Long.parseLong(second.get(0).substring(3)));
    }

    @Test
    void aFreeTagCanBeLinkedOnlyOnce() {
        String code = newFreeTag();
        TagItem item = new TagItem("Keys", "Keys", "");

        assertTrue(tags.activate(code, "u1", item, Instant.now()));
        assertFalse(tags.activate(code, "u2", item, Instant.now())); // already taken

        Tag saved = tags.findByCode(code).orElseThrow();
        assertEquals("u1", saved.ownerId());
        assertEquals("active", saved.status());
        assertEquals("Keys", saved.item().name());
    }

    @Test
    void whenManyPeopleLinkTheSameTagAtOnceExactlyOneWins() throws Exception {
        String code = newFreeTag();
        TagItem item = new TagItem("Race", "Other", "");

        List<Callable<Boolean>> attempts = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            attempts.add(() -> tags.activate(code, "u1", item, Instant.now()));
        }

        ExecutorService pool = Executors.newFixedThreadPool(8);
        try {
            int winners = 0;
            for (Future<Boolean> result : pool.invokeAll(attempts)) {
                if (result.get()) {
                    winners++;
                }
            }
            assertEquals(1, winners);
        } finally {
            pool.shutdown();
        }
    }

    @Test
    void onlyTheOwnerCanChangeTheItem() {
        String code = newFreeTag();
        tags.activate(code, "u1", new TagItem("Old", "Other", ""), Instant.now());

        assertFalse(tags.updateItem(code, "u2", new TagItem("Hacked", "Other", ""))); // not the owner
        assertTrue(tags.updateItem(code, "u1", new TagItem("New", "Backpacks", "note")));
        assertEquals("New", tags.findByCode(code).orElseThrow().item().name());
    }

    @Test
    void eventsComeBackNewestFirstAndAreCappedAtTwoHundred() {
        String code = newFreeTag();
        tags.activate(code, "u1", new TagItem("Item", "Other", ""), Instant.now());
        Instant start = Instant.parse("2026-01-01T00:00:00Z");
        for (int i = 0; i < 205; i++) {
            tags.addEvent(code, new TagEvent("scan", start.plusSeconds(i), "Place " + i, null, null));
        }

        List<TagEvent> events = tags.findByCode(code).orElseThrow().events();
        assertEquals(200, events.size());
        assertEquals("Place 204", events.get(0).place()); // newest first
    }

    @Test
    void aBatchCanMixSizesAndEveryCodeStartsInactiveWithItsOwnShortCode() {
        List<Tag> created = generate(List.of(
                new BatchLine("sticker-circle-2.5", 2), new BatchLine("bagtag-card", 1)));

        assertEquals(3, created.size());
        assertEquals(3, created.stream().map(Tag::shortCode).distinct().count());
        Tag saved = tags.findByCode(created.get(0).code()).orElseThrow();
        assertEquals("inactive", saved.status());
        assertEquals("sticker-circle-2.5", saved.size());
        assertTrue(ShortCodes.isValid(saved.shortCode()));
        assertEquals("bagtag-card", tags.findByCode(created.get(2).code()).orElseThrow().size());
    }

    @Test
    void anInactiveCodeCanOnlyBeClaimedAfterAnAdminActivatesIt() {
        String code = generate(List.of(new BatchLine("keychain-3", 1))).get(0).code();
        TagItem item = new TagItem("Keys", "Keys", "");

        assertFalse(tags.activate(code, "u1", item, Instant.now()));
        assertEquals("unassigned", tagService.markReady(List.of(code)).get(0).status());
        assertTrue(tags.activate(code, "u1", item, Instant.now()));
    }

    @Test
    void aShortCodeLeadsBackToItsTagWithOrWithoutThePrintedPrefix() {
        Tag tag = generate(List.of(new BatchLine("sticker-square-1", 1))).get(0);

        assertEquals(tag.code(), tagService.resolveShortCode(tag.shortCode()));
        assertEquals(tag.code(), tagService.resolveShortCode("rv-" + tag.shortCode().toLowerCase()));
        assertThrows(ApiException.class, () -> tagService.resolveShortCode("RV-0000000"));
    }

    @Test
    void anAdminCanAssignAnItemAndClearItAgain() {
        String code = newFreeTag();

        Tag assigned = tagService.assign(code, true, "Keys");
        assertEquals("Keys", assigned.assignment().item());
        assertThrows(ApiException.class, () -> tagService.assign(code, true, " "));
        assertNull(tagService.assign(code, false, null).assignment());
    }

    @Test
    void badBatchesAreRefused() {
        assertThrows(ApiException.class, () -> generate(List.of(new BatchLine("sticker-square-5", 1))));
        assertThrows(ApiException.class, () -> generate(List.of(new BatchLine("bagtag-card", 501))));
        assertThrows(ApiException.class, () -> generate(List.of()));
        // a huge qty must be refused, not overflow the total into a small (or negative) number that passes the limit
        assertThrows(ApiException.class, () -> generate(List.of(
                new BatchLine("bagtag-card", Integer.MAX_VALUE), new BatchLine("bagtag-card", 2))));
    }

    @Test
    void markReadyLoadsTheTagsInTheOrderGivenAndSkipsUnknownCodes() {
        List<Tag> made = generate(List.of(new BatchLine("keychain-3", 2)));
        String a = made.get(0).code();
        String b = made.get(1).code();

        List<Tag> ready = tagService.markReady(List.of(b, "RV-999999998", a));

        assertEquals(List.of(b, a), ready.stream().map(Tag::code).toList());
        assertTrue(ready.stream().allMatch(t -> Tag.UNASSIGNED.equals(t.status())));
    }

    @Test
    void batchCountsCanBeReadForOneAdmin() {
        tagService.generate(List.of(new BatchLine("keychain-3", 2)), "team-test-admin");

        List<BatchCount> mine = tags.batchCountsBy("team-test-admin");
        assertEquals(1, mine.size());
        assertEquals(2, mine.get(0).codes());
        assertTrue(tags.batchCountsBy("nobody").isEmpty());
    }

    @Test
    void generatingStillWorksWhenTheCounterRowIsMissing() {
        String existing = newFreeTag();
        jdbc.update("DELETE FROM tag_counter");

        String next = generate(List.of(new BatchLine("sticker-square-1", 2))).get(0).code();

        assertTrue(Long.parseLong(next.substring(3)) > Long.parseLong(existing.substring(3))); // continues after the highest code
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM tag_counter", Integer.class));
    }
}
