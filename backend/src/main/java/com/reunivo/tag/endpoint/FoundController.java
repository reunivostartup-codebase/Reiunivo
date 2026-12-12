package com.reunivo.tag.endpoint;

import com.reunivo.auth.service.AuthService;
import com.reunivo.common.service.RateLimiter;
import com.reunivo.config.AppProperties;
import com.reunivo.tag.dto.TagResponse;
import com.reunivo.tag.entity.Tag;
import com.reunivo.tag.service.TagService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** The public side of a tag: what a stranger sees after scanning the QR. No login needed. */
@RestController
public class FoundController {

    private final TagService tags;
    private final AuthService auth;
    private final RateLimiter limiter;
    private final AppProperties props;

    public FoundController(TagService tags, AuthService auth, RateLimiter limiter, AppProperties props) {
        this.tags = tags;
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
     * GET /api/found/{code} -> { tag } with the item and note, but no history, no batch and no owner id
     * (the owner id is shown only to the owner). 404 TAG_NOT_FOUND for a code that doesn't exist.
     */
    @GetMapping("/api/found/{code}")
    public TagResponse found(@PathVariable String code, HttpServletRequest request) {
        // Record codes are numbered in order, so without a limit anyone could read every item name and note one by one.
        // Its own counter, so a finder page (which also calls the "public" ones) isn't slowed down.
        limiter.check("found:" + request.getRemoteAddr(), props.rateLimit().publicRequests(), Duration.ofMinutes(1));
        Tag tag = tags.get(code);
        boolean viewerIsOwner = auth.current(request).map(user -> user.id().equals(tag.ownerId())).orElse(false);
        return new TagResponse(tag.publicView(viewerIsOwner));
    }
}
