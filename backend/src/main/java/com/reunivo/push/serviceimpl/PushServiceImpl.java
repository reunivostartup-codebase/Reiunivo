package com.reunivo.push.serviceimpl;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.config.AppProperties;
import com.reunivo.push.dto.Alert;
import com.reunivo.push.entity.Subscription;
import com.reunivo.push.repository.PushRepository;
import com.reunivo.push.service.PushService;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * PushService: scan alerts on the owner's phone (Web Push). Browsers subscribe through PushController; when a finder scans a tag
 * or writes, notifyOwner() sends an encrypted push to every browser of the owner. Sending never blocks or fails the
 * finder's request: it runs in the background and only logs problems.
 */
@Service
public class PushServiceImpl implements PushService {

    private static final Logger LOG = LoggerFactory.getLogger(PushServiceImpl.class);
    /** Only real push services, so a stored address can never make this server call anywhere else. */
    private static final List<String> PUSH_HOSTS = List.of(
            "fcm.googleapis.com", "updates.push.services.mozilla.com", "push.apple.com", "notify.windows.com");
    private static final Duration SAME_TAG_PAUSE = Duration.ofMinutes(1); // at most one scan alert per tag per minute
    /** Above this many remembered tags, the ones whose pause is over are forgotten (see scanAlertDue). */
    private static final int REMEMBER_MAX = 1000;

    private final PushRepository subscriptions;
    private final VapidKeys keys;
    private final String subject;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    /** When each tag last sent a scan alert. Guarded by "this" (see scanAlertDue). */
    private final Map<String, Instant> lastScanAlert = new HashMap<>();

    public PushServiceImpl(PushRepository subscriptions, AppProperties props, ObjectMapper json) {
        this.subscriptions = subscriptions;
        this.json = json;
        AppProperties.Push push = props.push();
        if (push.publicKey().isBlank() || push.privateKey().isBlank()) {
            LOG.warn("RV_PUSH_PUBLIC_KEY / RV_PUSH_PRIVATE_KEY are not set: using a temporary key pair. "
                    + "Phones must allow alerts again after every restart. Set both in production.");
            this.keys = VapidKeys.random();
        } else {
            this.keys = VapidKeys.of(push.publicKey(), push.privateKey());
        }
        this.subject = push.subject();
    }

    /** The key browsers subscribe with (applicationServerKey). */
    @Override
    public String publicKey() {
        return keys.publicKeyText();
    }

    /** Saves a browser for this user. 400 for an address that isn't a known push service or keys that are missing. */
    @Override
    public void subscribe(String userId, String endpoint, String p256dh, String auth) {
        if (!isPushService(endpoint) || blank(p256dh) || blank(auth) || p256dh.length() > 200 || auth.length() > 100) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        subscriptions.save(new Subscription(endpoint, userId, p256dh, auth));
    }

    /** Stops alerts to this browser. Only the user's own browsers can be removed; unknown ones are ignored. */
    @Override
    public void unsubscribe(String userId, String endpoint) {
        if (!blank(endpoint)) {
            subscriptions.delete(endpoint, userId);
        }
    }

    /** A finder scanned the tag. Rate limited per tag, so repeated scans don't flood the owner's phone. */
    @Override
    public void scanned(String ownerId, String code, String itemName, String place) {
        if (!scanAlertDue(code, Instant.now())) {
            return;
        }
        notifyOwner(ownerId, scanAlert(code, itemName, place));
    }

    /** A finder wrote to the owner. */
    @Override
    public void messaged(String ownerId, String code, String itemName, String finderName, String text) {
        notifyOwner(ownerId, messageAlert(code, itemName, finderName, text));
    }

    // The wording is plain and factual on purpose: Chrome on Android hides alerts that read like a lure ("Someone found
    // your…", "Tap to see") as "possible spam" and then plays no sound. Every alert names Reunivo and the tag's code.

    /** "Reunivo: tag RV-000000001 scanned" / "Your tag on House keys was scanned near Delhi." */
    static Alert scanAlert(String code, String itemName, String place) {
        String where = blank(place) || place.startsWith("Location not") ? "" : " near " + place;
        return new Alert("Reunivo: tag " + code + " scanned", "Your tag on " + itemLabel(itemName) + " was scanned" + where + ".",
                "/allQRsListed/" + code, "scan-" + code);
    }

    /** "Reunivo: new message about House keys" / "Ankit: Found them at the metro help desk." */
    static Alert messageAlert(String code, String itemName, String finderName, String text) {
        String who = blank(finderName) ? "Finder" : finderName;
        String preview = text.length() > 120 ? text.substring(0, 117) + "…" : text;
        return new Alert("Reunivo: new message about " + itemLabel(itemName), who + ": " + preview, "/messages?item=" + code, "chat-" + code);
    }

    /**
     * True when this tag may send a scan alert now: its last alert was at least a minute ago. Records the alert.
     * Scans during the pause don't extend it. Tags whose pause is over are forgotten once many are remembered,
     * so the map holds about one minute of scanned tags instead of every tag ever scanned.
     */
    synchronized boolean scanAlertDue(String code, Instant now) {
        if (lastScanAlert.size() >= REMEMBER_MAX) {
            lastScanAlert.values().removeIf(at -> !at.plus(SAME_TAG_PAUSE).isAfter(now));
        }
        Instant last = lastScanAlert.get(code);
        if (last != null && last.plus(SAME_TAG_PAUSE).isAfter(now)) {
            return false;
        }
        lastScanAlert.put(code, now);
        return true;
    }

    /** How many tags scanAlertDue remembers. For tests. */
    synchronized int rememberedScanAlerts() {
        return lastScanAlert.size();
    }

    /**
     * Sends the alert to every browser of the owner, in the background. Gone browsers are removed.
     * Never throws: the finder's scan or message is already saved, and a failed alert must not turn it into an error.
     */
    void notifyOwner(String ownerId, Alert alert) {
        try {
            List<Subscription> targets = subscriptions.findByUser(ownerId);
            if (targets.isEmpty()) {
                return;
            }
            byte[] payload = json.writeValueAsBytes(alert);
            for (Subscription s : targets) {
                send(s, payload);
            }
        } catch (Exception e) {
            LOG.warn("Push alert could not be sent: {}", e.getMessage());
        }
    }

    /** The item's name, or "your item" when it has none. */
    private static String itemLabel(String itemName) {
        return blank(itemName) ? "your item" : itemName;
    }

    private void send(Subscription s, byte[] payload) {
        try {
            URI endpoint = URI.create(s.endpoint());
            String audience = endpoint.getScheme() + "://" + endpoint.getHost();
            long expires = Instant.now().plus(Duration.ofHours(12)).getEpochSecond();
            HttpRequest request = HttpRequest.newBuilder(endpoint)
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Encoding", "aes128gcm")
                    .header("Content-Type", "application/octet-stream")
                    .header("TTL", "86400")
                    .header("Urgency", "high")
                    .header("Authorization", WebPushCrypto.vapidHeader(keys, audience, subject, expires))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(WebPushCrypto.encrypt(payload, s.p256dh(), s.auth())))
                    .build();
            http.sendAsync(request, HttpResponse.BodyHandlers.discarding()).thenAccept(res -> {
                if (res.statusCode() == 404 || res.statusCode() == 410) {
                    subscriptions.deleteGone(s.endpoint()); // the browser unsubscribed or the subscription expired
                } else if (res.statusCode() >= 400) {
                    LOG.warn("Push service answered {} for {}", res.statusCode(), endpoint.getHost());
                }
            }).exceptionally(e -> {
                LOG.warn("Push to {} failed: {}", endpoint.getHost(), e.getMessage());
                return null;
            });
        } catch (Exception e) {
            LOG.warn("Push could not be prepared: {}", e.getMessage());
        }
    }

    /** https and a host of a known push service (exact name or a sub-domain of it). */
    static boolean isPushService(String endpoint) {
        if (blank(endpoint) || endpoint.length() > 1000) {
            return false;
        }
        try {
            URI uri = URI.create(endpoint);
            String host = uri.getHost();
            return "https".equals(uri.getScheme()) && host != null
                    && PUSH_HOSTS.stream().anyMatch(h -> host.equals(h) || host.endsWith("." + h));
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }
}
