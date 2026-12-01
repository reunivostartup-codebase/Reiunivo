package com.reunivo.tag;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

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

    /** Makes a brand-new unassigned tag and returns its code. */
    private String newFreeTag() {
        String code = tags.reserveCodes(1).get(0);
        tags.insert(new Tag(code, "small", Tag.UNASSIGNED, null, "B-TEST", null, null, List.of()));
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
        assertTrue(tags.updateItem(code, "u1", new TagItem("New", "Bag", "note")));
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
    void generatingABatchCreatesAllTheTags() {
        List<Tag> created = tagService.generate("large", 2);

        assertEquals(2, created.size());
        for (Tag tag : created) {
            Tag saved = tags.findByCode(tag.code()).orElseThrow();
            assertEquals("unassigned", saved.status());
            assertEquals("large", saved.size());
        }
    }
}
