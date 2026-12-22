package com.reunivo.found.serviceimpl;

import com.reunivo.calling.service.CallBridge;
import com.reunivo.chat.dto.SendInput;
import com.reunivo.chat.entity.ChatMessage;
import com.reunivo.chat.service.ChatService;
import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.common.service.RateLimiter;
import com.reunivo.common.util.Validators;
import com.reunivo.found.dto.CallRequest;
import com.reunivo.found.dto.FoundResponse;
import com.reunivo.found.dto.ReportRequest;
import com.reunivo.found.service.FoundService;
import com.reunivo.location.dto.LocationRequest;
import com.reunivo.location.service.LocationService;
import com.reunivo.tag.dto.EventInput;
import com.reunivo.tag.entity.Tag;
import com.reunivo.tag.service.TagService;
import com.reunivo.user.entity.User;
import com.reunivo.user.repository.UserRepository;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;
import org.springframework.stereotype.Service;

/** FoundService: the finder's Report Found and masked call, on top of the existing chat, location and push services. */
@Service
public class FoundServiceImpl implements FoundService {

    private static final int PLACE_MAX = 120;
    /** A finder may start at most this many calls per 10 minutes, and a tag at most CALLS_PER_TAG per hour. */
    private static final int CALLS_PER_FINDER = 3;
    private static final int CALLS_PER_TAG = 10;

    private final TagService tags;
    private final ChatService chat;
    private final LocationService locations;
    private final UserRepository users;
    private final CallBridge calls;
    private final RateLimiter limiter;

    public FoundServiceImpl(TagService tags, ChatService chat, LocationService locations, UserRepository users, CallBridge calls, RateLimiter limiter) {
        this.tags = tags;
        this.chat = chat;
        this.locations = locations;
        this.users = users;
        this.calls = calls;
        this.limiter = limiter;
    }

    @Override
    public FoundResponse view(String code, Optional<User> viewer) {
        Tag tag = tags.get(code);
        boolean viewerIsOwner = viewer.map(user -> user.id().equals(tag.ownerId())).orElse(false);
        Tag shown = tag.publicView(viewerIsOwner);
        String visual = ItemVisuals.forCategory(shown.item() == null ? null : shown.item().category());
        return new FoundResponse(shown, visual, tag.isActive() && ownerPhone(tag).isPresent());
    }

    @Override
    public ChatMessage report(String code, ReportRequest body) {
        Tag tag = linkedTag(code);
        if (body == null) {
            throw new ApiException(ErrorCode.INVALID_LOCATION);
        }
        boolean sentPosition = body.lat() != null || body.lng() != null;
        boolean hasPosition = isPosition(body.lat(), body.lng());
        String place = Validators.truncate(Validators.clean(body.place()), PLACE_MAX);
        if ((sentPosition && !hasPosition) || (!hasPosition && place.isEmpty())) {
            throw new ApiException(ErrorCode.INVALID_LOCATION);
        }

        String where = hasPosition ? positionText(body.lat(), body.lng(), body.accuracy()) : place;
        String text = "📍 I found your " + itemLabel(tag) + ". " + (hasPosition ? "My current location: " : "I'm at: ") + where;
        // The chat checks the finder id, limits how often they write and sends the owner a push alert.
        ChatMessage message = chat.send(tag.code(), new SendInput("finder", body.finderId(), null, body.name(), text), Optional.empty());

        if (hasPosition) {
            locations.record(new LocationRequest(tag.code(), body.lat(), body.lng())); // stored rounded to about 1 km
        }
        String finder = Validators.clean(body.name());
        String eventPlace = hasPosition ? String.format(Locale.ROOT, "Near %.4f, %.4f", body.lat(), body.lng()) : place;
        tags.addEvent(tag.code(), new EventInput("message", eventPlace, finder.isEmpty() ? "A finder" : finder, text));
        return message;
    }

    @Override
    public void call(String code, CallRequest body) {
        Tag tag = linkedTag(code);
        if (body == null || !Validators.isFinderId(body.finderId())) {
            throw new ApiException(ErrorCode.INVALID_FINDER);
        }
        String finderPhone = indianMobile(body.phone()).orElseThrow(() -> new ApiException(ErrorCode.INVALID_MOBILE));
        String ownerPhone = ownerPhone(tag).orElseThrow(() -> new ApiException(ErrorCode.CALLING_UNAVAILABLE));
        if (finderPhone.equals(ownerPhone)) {
            throw new ApiException(ErrorCode.INVALID_MOBILE);
        }
        limiter.check("call-finder:" + body.finderId(), CALLS_PER_FINDER, Duration.ofMinutes(10));
        limiter.check("call-tag:" + tag.code(), CALLS_PER_TAG, Duration.ofHours(1));
        calls.connect("+91" + finderPhone, "+91" + ownerPhone);
    }

    // ---- helpers ----------------------------------------------------------------------------------------------

    /** The owner's 10-digit mobile, when calling is on and the owner has one. */
    private Optional<String> ownerPhone(Tag tag) {
        if (!calls.enabled() || tag.ownerId() == null) {
            return Optional.empty();
        }
        return users.findById(tag.ownerId()).map(User::mobile).filter(Validators::isMobile).map(String::trim);
    }

    /** Reports and calls only exist for linked tags. Anything else is TAG_NOT_FOUND. */
    private Tag linkedTag(String code) {
        Tag tag = tags.get(code);
        if (!tag.isActive()) {
            throw new ApiException(ErrorCode.TAG_NOT_FOUND);
        }
        return tag;
    }

    /** "98765 43210", "+91 98765-43210" or "098765 43210" -> "9876543210". Empty for anything else. */
    static Optional<String> indianMobile(String phone) {
        if (phone == null) {
            return Optional.empty();
        }
        String digits = phone.replaceAll("[\\s()+.-]", "");
        if (!digits.matches("\\d+")) {
            return Optional.empty();
        }
        if (digits.length() == 12 && digits.startsWith("91")) {
            digits = digits.substring(2);
        } else if (digits.length() == 11 && digits.startsWith("0")) {
            digits = digits.substring(1);
        }
        return digits.matches("[6-9]\\d{9}") ? Optional.of(digits) : Optional.empty();
    }

    private static boolean isPosition(Double lat, Double lng) {
        return lat != null && lng != null && !lat.isNaN() && !lng.isNaN() && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    }

    /** A map link the owner can open, with the browser's accuracy when it was sent (about 11 m precision). */
    private static String positionText(double lat, double lng, Double accuracy) {
        String link = String.format(Locale.ROOT, "https://maps.google.com/?q=%.4f,%.4f", lat, lng);
        if (accuracy == null || accuracy.isNaN() || accuracy <= 0 || accuracy > 100_000) {
            return link;
        }
        return link + " (within about " + Math.max(10, Math.round(accuracy / 10.0) * 10) + " m)";
    }

    private static String itemLabel(Tag tag) {
        String name = TagService.itemName(tag);
        return name == null || name.isBlank() ? "item" : name.trim();
    }
}
