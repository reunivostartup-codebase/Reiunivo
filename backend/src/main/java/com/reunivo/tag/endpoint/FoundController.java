package com.reunivo.tag.endpoint;

import com.reunivo.auth.service.AuthService;
import com.reunivo.chat.dto.MessageResponse;
import com.reunivo.common.service.RateLimiter;
import com.reunivo.config.AppProperties;
import com.reunivo.found.dto.CallRequest;
import com.reunivo.found.dto.FoundResponse;
import com.reunivo.found.dto.ReportRequest;
import com.reunivo.found.service.FoundService;
import com.reunivo.tag.service.TagService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The public side of a tag: what a stranger sees and can do after scanning the QR. No login needed. */
@RestController
public class FoundController {

    /** Report Found and calls per visitor address per 10 minutes: plenty for a real finder, too few to pester an owner. */
    private static final int REPORTS_PER_ADDRESS = 10;
    private static final int CALLS_PER_ADDRESS = 5;

    private final TagService tags;
    private final FoundService found;
    private final AuthService auth;
    private final RateLimiter limiter;
    private final AppProperties props;

    public FoundController(TagService tags, FoundService found, AuthService auth, RateLimiter limiter, AppProperties props) {
        this.tags = tags;
        this.found = found;
        this.auth = auth;
        this.limiter = limiter;
        this.props = props;
    }

    /** GET /api/s/{shortCode} -> { code }: the short link inside a printed QR. 404 TAG_NOT_FOUND when unknown. */
    @GetMapping("/api/s/{shortCode}")
    public Map<String, String> resolve(@PathVariable String shortCode, HttpServletRequest request) {
        limiter.check("public:" + request.getRemoteAddr(), props.rateLimit().publicRequests(), Duration.ofMinutes(1));
        return Map.of("code", tags.resolveShortCode(shortCode));
    }

    /**
     * GET /api/found/{code} -> { tag, visual, canCall }. The tag has the item and note, but no history, no batch and no
     * owner id (the owner id is shown only to the owner). visual names the item illustration (see ItemVisuals);
     * canCall says whether the Call (Masked) button can work. 404 TAG_NOT_FOUND for a code that doesn't exist.
     */
    @GetMapping("/api/found/{code}")
    public FoundResponse found(@PathVariable String code, HttpServletRequest request) {
        // Record codes are numbered in order, so without a limit anyone could read every item name and note one by one.
        // Its own counter, so a finder page (which also calls the "public" ones) isn't slowed down.
        limiter.check("found:" + request.getRemoteAddr(), props.rateLimit().publicRequests(), Duration.ofMinutes(1));
        return found.view(code, auth.current(request));
    }

    /**
     * POST /api/found/{code}/report { finderId, name?, lat, lng, accuracy? | place } -> 201 { message }.
     * Report Found: the owner gets the location as a message in this finder's chat, plus a push alert.
     * The browser asks for location only after the finder taps the button; nothing is tracked after that.
     */
    @PostMapping("/api/found/{code}/report")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse report(@PathVariable String code, @RequestBody ReportRequest body, HttpServletRequest request) {
        limiter.check("report:" + request.getRemoteAddr(), REPORTS_PER_ADDRESS, Duration.ofMinutes(10));
        return new MessageResponse(found.report(code, body));
    }

    /**
     * POST /api/found/{code}/call { finderId, phone } -> 202 { status: "connecting" }.
     * Call (Masked): the provider rings the finder's phone, then connects the owner. Neither sees the other's number.
     */
    @PostMapping("/api/found/{code}/call")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Map<String, String> call(@PathVariable String code, @RequestBody CallRequest body, HttpServletRequest request) {
        limiter.check("call-address:" + request.getRemoteAddr(), CALLS_PER_ADDRESS, Duration.ofMinutes(10));
        found.call(code, body);
        return Map.of("status", "connecting");
    }
}
