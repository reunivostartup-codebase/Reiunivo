package com.reunivo.tag;

import com.reunivo.auth.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** The public side of a tag: what a stranger sees after scanning the QR. No login needed. */
@RestController
public class FoundController {

    private final TagService tags;
    private final AuthService auth;

    public FoundController(TagService tags, AuthService auth) {
        this.tags = tags;
        this.auth = auth;
    }

    /**
     * GET /api/found/{code} -> { tag } with the item and note, but no history, no batch and no owner id
     * (the owner id is shown only to the owner). 404 TAG_NOT_FOUND for a code that doesn't exist.
     */
    @GetMapping("/api/found/{code}")
    public TagController.TagResponse found(@PathVariable String code, HttpServletRequest request) {
        Tag tag = tags.get(code);
        boolean viewerIsOwner = auth.current(request).map(user -> user.id().equals(tag.ownerId())).orElse(false);
        return new TagController.TagResponse(tag.publicView(viewerIsOwner));
    }
}
