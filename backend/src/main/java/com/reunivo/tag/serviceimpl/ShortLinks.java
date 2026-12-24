package com.reunivo.tag.serviceimpl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
 * The short link printed under every QR, at most 11 characters, e.g. x.gd/k7m2qx. It leads to <site>/s/<short code>.
 *
 * Made with the free link shortener x.gd (with a free API key, RV_SHORT_LINK_KEY): a short domain we don't have to
 * buy, and it redirects straight to our page, with no preview page in between. The QR itself keeps holding our own
 * link, so scanning never depends on the shortener; only the text under it does. Tried and dropped: da.gd (links
 * stopped redirecting minutes after being made), v.gd (always shows browsers a preview page first) and is.gd (refuses
 * requests from cloud servers such as ours: 403).
 *
 * Links are made in the background, one at a time with a pause in between: when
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
    public static final int MAX_LENGTH = 11;
    private static final int TRIES_PER_TAG = 8;
    private static final int PAGE = 20;
    /** Between links made while an admin waits to print: short. */
    private static final long NOW_PAUSE_MILLIS = 300;

    private static final Logger LOG = LoggerFactory.getLogger(ShortLinks.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    /** What the shortener said when asked for one link. */
    public sealed interface Answer {
        /** The link was made: the address it answered with, e.g. https://x.gd/k7m2qx. */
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
        this(tags, props.shortLinks(), new HttpShortener(props.shortLinks().createUrl(), props.shortLinks().apiKey()));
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
     * its short URL. Stops at the first failure (e.g. x.gd's limit, or a wrong key). Unknown codes are skipped.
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
                    LOG.warn("Short links are off: the shortener answered \"{}\", which is not a link of at most {} characters (asked for /{}). "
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

    /**
     * "https://x.gd/k7m2qx" -> "x.gd/k7m2qx": the link as printed, or null when it isn't a short link of at most
     * MAX_LENGTH characters (domain, one slash, letters and digits). Usually it ends in the slug asked for; a code the
     * shortener chose itself is accepted too, as long as it is that short.
     */
    static String printed(String link, String slug) {
        String value = link == null ? "" : link.trim().replaceFirst("^https?://", "").replaceFirst("^www\\.", "");
        boolean shortLink = value.matches("^[a-z0-9.-]+\\.[a-z]{2,}/[A-Za-z0-9_]+$");
        return shortLink && value.length() <= MAX_LENGTH ? value : null;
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
     * The real shortener: GET createUrl with {url}, {slug} and {key} filled in. It answers with the new link, as plain
     * text (is.gd, v.gd) or as JSON { "status": 200, "shorturl": "https://x.gd/…" } (x.gd). A code someone else has
     * is "taken" (a 4xx, or a JSON status like 409): another code is tried. 401/403 (bad key), 429 (limit) and 5xx
     * stop for now. The address holds the API key, so it is never logged.
     */
    static final class HttpShortener implements Shortener {
        private static final ObjectMapper JSON = new ObjectMapper();
        private final String createUrl;
        private final String apiKey;
        private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

        HttpShortener(String createUrl, String apiKey) {
            this.createUrl = createUrl;
            this.apiKey = apiKey;
        }

        @Override
        public Answer shorten(String longUrl, String slug) {
            String address = createUrl
                    .replace("{url}", URLEncoder.encode(longUrl, StandardCharsets.UTF_8))
                    .replace("{slug}", URLEncoder.encode(slug, StandardCharsets.UTF_8))
                    .replace("{key}", URLEncoder.encode(apiKey, StandardCharsets.UTF_8));
            HttpRequest request = HttpRequest.newBuilder(URI.create(address))
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", "reunivo-short-links")
                    .GET()
                    .build();
            try {
                HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
                return answer(response.statusCode(), response.body());
            } catch (IOException | IllegalArgumentException e) {
                return new Answer.Failed(e.getClass().getSimpleName());
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return new Answer.Failed("interrupted");
            }
        }

        /** Reads the shortener's answer: plain text or JSON (where the JSON "status" counts over the HTTP one). */
        static Answer answer(int httpStatus, String body) {
            String text = body == null ? "" : body.trim();
            int status = httpStatus;
            String link = text;
            if (text.startsWith("{")) {
                try {
                    JsonNode json = JSON.readTree(text);
                    status = json.path("status").asInt(httpStatus);
                    link = json.path("shorturl").asText("");
                } catch (IOException e) {
                    return new Answer.Failed("unreadable answer");
                }
            }
            if (status == 200 && !link.isBlank()) {
                return new Answer.Made(link);
            }
            if (status == 401 || status == 403) {
                return new Answer.Failed("refused (HTTP " + status + "): check RV_SHORT_LINK_KEY");
            }
            if (status == 429) {
                return new Answer.Failed("the shortener's limit was reached (HTTP 429)");
            }
            if (status >= 400 && status < 500) {
                return new Answer.Taken();
            }
            return new Answer.Failed("HTTP " + status);
        }
    }
}
