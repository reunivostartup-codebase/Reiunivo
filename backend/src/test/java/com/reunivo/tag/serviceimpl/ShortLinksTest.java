package com.reunivo.tag.serviceimpl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.reunivo.config.AppProperties;
import com.reunivo.tag.dto.BatchLine;
import com.reunivo.tag.entity.Tag;
import com.reunivo.tag.repository.TagRepository;
import com.reunivo.tag.service.TagService;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/** Short links under the QR: made with a fake shortener here, never the real service. */
@SpringBootTest
@ActiveProfiles("local")
class ShortLinksTest {

    private static final AppProperties.ShortLinks ON = new AppProperties.ShortLinks("https://site.example/", "unused", 5, 0);

    @Autowired
    TagRepository tags;

    @Autowired
    TagService tagService;

    /** A shortener like is.gd: answers https://is.gd/<slug>, and 406 (taken) for a slug it has already given out. */
    static class FakeVgd implements ShortLinks.Shortener {
        final Set<String> used = new HashSet<>();
        final List<String> asked = new ArrayList<>();
        int takenFirst;

        @Override
        public ShortLinks.Answer shorten(String longUrl, String slug) {
            asked.add(longUrl);
            if (takenFirst > 0) {
                takenFirst--;
                return new ShortLinks.Answer.Taken();
            }
            return used.add(slug) ? new ShortLinks.Answer.Made("https://is.gd/" + slug + "\n") : new ShortLinks.Answer.Taken();
        }
    }

    private Tag tag(String code) {
        return tags.findByCode(code).orElseThrow();
    }

    @Test
    void everyTagGetsALinkOfAtMostElevenCharactersToItsShortCode() {
        List<Tag> created = tagService.generate(List.of(new BatchLine("sticker-square-2", 3)), null);
        FakeVgd shortener = new FakeVgd();
        shortener.takenFirst = 2; // the first two slugs are someone else's: another one is tried

        new ShortLinks(tags, ON, shortener).fill();

        for (Tag made : created) {
            String link = tag(made.code()).shortUrl();
            assertTrue(link.matches("^is\\.gd/[" + ShortLinks.SLUG_ALPHABET + "]{5}$"), link);
            assertTrue(link.length() <= ShortLinks.MAX_LENGTH);
            assertTrue(shortener.asked.contains("https://site.example/s/" + made.shortCode()));
        }
        assertTrue(tags.withoutShortUrl(10).isEmpty());
        assertEquals(0, new ShortLinks(tags, ON, shortener).fill()); // nothing left to do
    }

    @Test
    void aFailingShortenerStopsTheRunAndLeavesTheTagForNextTime() {
        Tag made = tagService.generate(List.of(new BatchLine("keychain-3", 1)), null).get(0);
        assertEquals(0, new ShortLinks(tags, ON, (url, slug) -> new ShortLinks.Answer.Failed("HTTP 503")).fill());
        assertNull(tag(made.code()).shortUrl());

        new ShortLinks(tags, ON, new FakeVgd()).fill();
        assertTrue(tag(made.code()).shortUrl().startsWith("is.gd/"));
    }

    @Test
    void aLinkLongerThanTenCharactersIsNeverStored() {
        Tag made = tagService.generate(List.of(new BatchLine("keychain-3", 1)), null).get(0);
        new ShortLinks(tags, ON, (url, slug) -> new ShortLinks.Answer.Made("https://tinyurl.com/" + slug)).fill();
        assertNull(tag(made.code()).shortUrl());
        new ShortLinks(tags, ON, new FakeVgd()).fill(); // leave nothing behind for the other tests
    }

    @Test
    void anAdminAboutToPrintGetsTheMissingLinksRightAway() {
        List<Tag> created = tagService.generate(List.of(new BatchLine("bagtag-card", 2)), null);
        List<String> codes = created.stream().map(Tag::code).toList();
        FakeVgd shortener = new FakeVgd();
        new ShortLinks(tags, ON, shortener).makeNow(codes);
        for (String code : codes) {
            assertTrue(tag(code).shortUrl().startsWith("is.gd/"));
        }
        int asked = shortener.asked.size();
        new ShortLinks(tags, ON, shortener).makeNow(codes); // already made: is.gd isn't asked again
        assertEquals(asked, shortener.asked.size());
        new ShortLinks(tags, ON, new FakeVgd()).fill(); // leave nothing behind for the other tests
    }

    @Test
    void makingLinksNowStopsAtTheFirstFailure() {
        List<Tag> created = tagService.generate(List.of(new BatchLine("keychain-3", 2)), null);
        List<String> asked = new ArrayList<>();
        new ShortLinks(tags, ON, (url, slug) -> { asked.add(url); return new ShortLinks.Answer.Failed("HTTP 502"); })
                .makeNow(created.stream().map(Tag::code).toList());
        assertEquals(1, asked.size());
        assertNull(tag(created.get(0).code()).shortUrl());
        new ShortLinks(tags, ON, new FakeVgd()).fill();
    }

    @Test
    void printedFormDropsTheSchemeAndChecksTheSlugAndLength() {
        assertEquals("da.gd/k7m2", ShortLinks.printed("https://da.gd/k7m2\n", "k7m2"));
        assertEquals("is.gd/k7m2q", ShortLinks.printed("https://is.gd/k7m2q", "k7m2q"));
        assertNull(ShortLinks.printed("https://is.gd/k7m2qx", "k7m2qx")); // 12 characters
        assertNull(ShortLinks.printed("https://da.gd/abcd", "k7m2")); // not the slug asked for
        assertNull(ShortLinks.printed("Error: taken", "k7m2"));
        assertNull(ShortLinks.printed(null, "k7m2"));
    }

    @Test
    void offWithoutASiteAddress() {
        AppProperties.ShortLinks off = new AppProperties.ShortLinks("", "https://is.gd/create.php?format=simple&url={url}&shorturl={slug}", 5, 0);
        new ShortLinks(tags, off, (url, slug) -> {
            throw new AssertionError("must not call the shortener");
        }).fillSoon();
    }
}
