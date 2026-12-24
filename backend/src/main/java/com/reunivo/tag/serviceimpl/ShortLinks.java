package com.reunivo.tag.serviceimpl;

import com.reunivo.config.AppProperties;
import com.reunivo.tag.repository.TagRepository;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * The short link printed under every QR, at most 10 characters, e.g. v.gd/k7m2q. It leads to <site>/s/<short code>.
 *
 * Made with a free link shortener (v.gd by default, from the people behind is.gd; no account or key): a short domain
 * we don't have to buy. The QR itself keeps holding our own link, so scanning never depends on the shortener; only the
 * text under it does. A person typing the link into a browser sees v.gd's preview page (it shows our address) and
 * taps through once. (da.gd was tried first and dropped: its links stopped redirecting minutes after being made.)
 *
 * Links are made in the background, one at a time with a pause in between (v.gd allows 200 an hour): when
 * the app starts, after an admin generates codes, and when an admin opens the tag list. A tag without a link yet
 * prints its code (RV-K7M2QXP) instead. There is no timer, so the database can still go to sleep when nobody uses the
 * site. If the shortener can't be reached, the run stops and the next trigger tries again.
 *
 * Slugs are lower case (people type URLs in lower case) from an alphabet without 0, 1, i, l and o. The shortener's
 * links are shared with everyone else using it, so a slug someone else already has is simply skipped.
 */
@Component
@Order(6) // after ShortCodes, which gives old tags the short code these links lead to
public class ShortLinks implements ApplicationRunner {

    public static final String SLUG_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
    /** No printed link is ever longer than this (without https://). */
    public static final int MAX_LENGTH = 10;
    private static final int TRIES_PER_TAG = 8;
    private static final int PAGE = 20;
    /** Between links made while an admin waits to print: short, v.gd allows bursts within its 200 an hour. */
    private static final long NOW_PAUSE_MILLIS = 300;

    private static final Logger LOG = LoggerFactory.getLogger(ShortLinks.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    /** What the shortener said when asked for one link. */
    public sealed interface Answer {
        /** The link was made: the address it answered with, e.g. https://v.gd/k7m2q. */
        record Made(String link) implements Answer {
        }

        /** Somebody already has this slug: try another. */
        record Taken() implements Answer {
        }

        /** It couldn't be reached or refused: stop for now. */
        record Failed(String why) implements Answer {
        }
    }

    /** Asks the shortener for one link: longUrl under this slug. */
    @FunctionalInterface
    public interface Shortener {
        Answer shorten(String longUrl, String slug);
    }

    private final TagRepository tags;
    private final AppProperties.ShortLinks config;
    private final Shortener shortener;
    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread thread = new Thread(r, "short-links");
        thread.setDaemon(true);
        return thread;
    });
    private final AtomicBoolean running = new AtomicBoolean(false);
    /** One link at a time, whether made in the background or for an admin printing, so a tag never gets two. */
    private final Object oneAtATime = new Object();

    @Autowired
    public ShortLinks(TagRepository tags, AppProperties props) {
        this(tags, props.shortLinks(), new HttpShortener(props.shortLinks().createUrl()));
    }

    /** For tests: a fake shortener instead of the real service. */
    public ShortLinks(TagRepository tags, AppProperties.ShortLinks config, Shortener shortener) {
        this.tags = tags;
        this.config = config;
        this.shortener = shortener;
    }

    @Override
    public void run(ApplicationArguments args) {
        fillSoon();
    }

    /** Starts making the missing links in the background, unless that is already happening or links are off. */
    public void fillSoon() {
        if (!config.isConfigured() || !running.compareAndSet(false, true)) {
            return;
        }
        worker.submit(() -> {
            try {
                fill();
            } catch (RuntimeException e) {
                LOG.warn("Short links stopped: {}", e.toString());
            } finally {
                running.set(false);
            }
        });
    }

    /** Makes links for every tag that has none, until none are left or the shortener fails. Returns how many were made. */
    public int fill() {
        int made = 0;
        while (true) {
            List<String[]> page = tags.withoutShortUrl(PAGE);
            if (page.isEmpty()) {
                return made;
            }
            for (String[] tag : page) {
                if (!makeOne(tag[0], config.pauseMillis())) {
                    return made;
                }
                made++;
                pause(config.pauseMillis());
            }
        }
    }

    /**
     * Makes the missing links for these tags right away, for an admin about to print them: every printed tag must carry
     * its short URL. Stops at the first failure (e.g. v.gd's hourly limit). Unknown codes are skipped.
     */
    public void makeNow(List<String> codes) {
        if (!config.isConfigured()) {
            return;
        }
        for (String code : codes) {
            Optional<String[]> state = tags.shortLinkState(code);
            if (state.isEmpty() || state.get()[0] == null || state.get()[1] != null) {
                continue;
            }
            if (!makeOne(code, NOW_PAUSE_MILLIS)) {
                return;
            }
            pause(NOW_PAUSE_MILLIS);
        }
    }

    /** Makes and saves one tag's link unless it has one by now. False when the shortener failed. */
    private boolean makeOne(String code, long pauseOnTaken) {
        synchronized (oneAtATime) {
            Optional<String[]> state = tags.shortLinkState(code);
            if (state.isEmpty() || state.get()[0] == null || state.get()[1] != null) {
                return true; // gone, or made meanwhile
            }
            String link = linkFor(state.get()[0], pauseOnTaken);
            if (link == null) {
                return false;
            }
            tags.setShortUrl(code, link);
            return true;
        }
    }

    /** A new short link to <site>/s/<shortCode>, as printed (no https://), or null when the shortener failed. */
    String linkFor(String shortCode) {
        return linkFor(shortCode, config.pauseMillis());
    }

    private String linkFor(String shortCode, long pauseOnTaken) {
        String longUrl = config.siteUrl().replaceAll("/+$", "") + "/s/" + shortCode;
        for (int i = 0; i < TRIES_PER_TAG; i++) {
            String slug = slug(config.slugLength());
            Answer answer = shortener.shorten(longUrl, slug);
            if (answer instanceof Answer.Made made) {
                String printed = printed(made.link(), slug);
                if (printed == null) {
                    LOG.warn("Short links are off: the shortener answered \"{}\", which is not a link of at most {} characters ending in /{}. "
                            + "Use a shorter domain or a smaller rv.short-links.slug-length.", made.link(), MAX_LENGTH, slug);
                }
                return printed;
            }
            if (answer instanceof Answer.Failed failed) {
                LOG.warn("Short links paused, the shortener failed: {}", failed.why());
                return null;
            }
            pause(pauseOnTaken); // taken: another slug
        }
        LOG.warn("Short links paused: {} slugs in a row were taken; a longer slug-length may be needed.", TRIES_PER_TAG);
        return null;
    }

    /** "https://v.gd/k7m2q" -> "v.gd/k7m2q", or null if that is longer than MAX_LENGTH or isn't for this slug. */
    static String printed(String link, String slug) {
        String value = link == null ? "" : link.trim().replaceFirst("^https?://", "").replaceFirst("^www\\.", "");
        boolean ours = value.endsWith("/" + slug) && value.indexOf('/') == value.length() - slug.length() - 1;
        return ours && value.length() <= MAX_LENGTH ? value : null;
    }

    static String slug(int length) {
        StringBuilder slug = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            slug.append(SLUG_ALPHABET.charAt(RANDOM.nextInt(SLUG_ALPHABET.length())));
        }
        return slug.toString();
    }

    private static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted");
        }
    }

    /**
     * The real shortener: GET createUrl with {url} and {slug} filled in. It answers 200 with the new link as plain
     * text, or a 4xx when the slug is taken (v.gd and is.gd: 406; da.gd: 400). v.gd's rate limit answers 502: Failed.
     */
    static final class HttpShortener implements Shortener {
        private final String createUrl;
        private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

        HttpShortener(String createUrl) {
            this.createUrl = createUrl;
        }

        @Override
        public Answer shorten(String longUrl, String slug) {
            String address = createUrl
                    .replace("{url}", URLEncoder.encode(longUrl, StandardCharsets.UTF_8))
                    .replace("{slug}", URLEncoder.encode(slug, StandardCharsets.UTF_8));
            HttpRequest request = HttpRequest.newBuilder(URI.create(address))
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", "reunivo-short-links")
                    .GET()
                    .build();
            try {
                HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
                int status = response.statusCode();
                if (status == 200) {
                    return new Answer.Made(response.body());
                }
                if (status == 400 || status == 406 || status == 409) {
                    return new Answer.Taken();
                }
                return new Answer.Failed("HTTP " + status);
            } catch (IOException | IllegalArgumentException e) {
                return new Answer.Failed(e.getClass().getSimpleName());
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return new Answer.Failed("interrupted");
            }
        }
    }
}
