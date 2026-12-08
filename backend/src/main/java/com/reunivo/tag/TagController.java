package com.reunivo.tag;

import com.reunivo.auth.AuthService;
import com.reunivo.common.RateLimiter;
import com.reunivo.config.AppProperties;
import com.reunivo.user.User;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tags")
public class TagController {

    public record TagsResponse(List<Tag> tags) {
    }

    public record TagResponse(Tag tag) {
    }

    /** The owner is always the logged-in user, so the browser does not send one. */
    public record ActivateRequest(String code, TagService.ItemInput item) {
    }

    public record UpdateRequest(TagService.ItemInput item) {
    }

    public record EventRequest(TagService.EventInput event) {
    }

    public record GenerateRequest(List<TagService.BatchLine> lines) {
    }

    public record CodesRequest(List<String> codes) {
    }

    /** assign=false clears the assignment. context is admin_test or end_user. */
    public record AssignRequest(boolean assign, String item, String context) {
    }

    private final TagService tags;
    private final AuthService auth;
    private final RateLimiter limiter;
    private final AppProperties props;

    public TagController(TagService tags, AuthService auth, RateLimiter limiter, AppProperties props) {
        this.tags = tags;
        this.auth = auth;
        this.limiter = limiter;
        this.props = props;
    }

    /** GET /api/tags -> { tags }: admin sees all, a user sees their own, a visitor gets an empty list. */
    @GetMapping
    public TagsResponse list(HttpServletRequest request) {
        return new TagsResponse(tags.visibleTo(auth.current(request)));
    }

    /** POST /api/tags/generate (admin) { lines: [{ size, qty }] } -> { tags } the new, inactive tags. */
    @PostMapping("/generate")
    @ResponseStatus(HttpStatus.CREATED)
    public TagsResponse generate(@RequestBody GenerateRequest body, HttpServletRequest request) {
        auth.requireAdmin(request);
        return new TagsResponse(tags.generate(body.lines()));
    }

    /** POST /api/tags/ready (admin) { codes } -> { tags }: generated codes become claimable and scannable. */
    @PostMapping("/ready")
    public TagsResponse ready(@RequestBody CodesRequest body, HttpServletRequest request) {
        auth.requireAdmin(request);
        return new TagsResponse(tags.markReady(body.codes()));
    }

    /** POST /api/tags/{code}/assign (admin) { assign, item, context } -> { tag }. */
    @PostMapping("/{code}/assign")
    public TagResponse assign(@PathVariable String code, @RequestBody AssignRequest body, HttpServletRequest request) {
        auth.requireAdmin(request);
        return new TagResponse(tags.assign(code, body.assign(), body.item(), body.context()));
    }

    /** POST /api/tags/activate { code, item } -> { tag }: links an unassigned tag to the logged-in user. */
    @PostMapping("/activate")
    public TagResponse activate(@RequestBody ActivateRequest body, HttpServletRequest request) {
        User user = auth.require(request);
        return new TagResponse(tags.activate(body.code(), user, body.item()));
    }

    /** GET /api/tags/{code} -> { tag } (login needed). Full details for the owner, just the status for others. */
    @GetMapping("/{code}")
    public TagResponse one(@PathVariable String code, HttpServletRequest request) {
        return new TagResponse(tags.lookup(code, auth.require(request)));
    }

    /** POST /api/tags/{code}/update { item } -> { tag }: the owner reuses the tag for another item. */
    @PostMapping("/{code}/update")
    public TagResponse update(@PathVariable String code, @RequestBody UpdateRequest body, HttpServletRequest request) {
        User user = auth.require(request);
        return new TagResponse(tags.update(code, user, body.item()));
    }

    /** POST /api/tags/{code}/events { event } (public): a finder's scan or message shows up in the owner's activity. */
    @PostMapping("/{code}/events")
    public Map<String, Boolean> addEvent(@PathVariable String code, @RequestBody EventRequest body, HttpServletRequest request) {
        limiter.check("public:" + request.getRemoteAddr(), props.rateLimit().publicRequests(), Duration.ofMinutes(1));
        tags.addEvent(code, body.event());
        return Map.of("ok", true);
    }
}
