package com.reunivo.found.service;

import com.reunivo.chat.entity.ChatMessage;
import com.reunivo.found.dto.CallRequest;
import com.reunivo.found.dto.FoundResponse;
import com.reunivo.found.dto.ReportRequest;
import com.reunivo.user.entity.User;
import java.util.Optional;

/** The finder's actions on a scanned tag: see it, report it found (with a location), and call the owner masked. */
public interface FoundService {

    /** The public view of a tag, its illustration key and whether masked calling is possible. 404 TAG_NOT_FOUND. */
    FoundResponse view(String code, Optional<User> viewer);

    /**
     * Tells the owner the item was found and where: a finder message in the finder's own thread (the owner gets a push
     * alert and sees it in Messages), an entry in the tag's activity, and an approximate (about 1 km) location record.
     * 400 INVALID_LOCATION without a valid position or place, INVALID_FINDER, 404 TAG_NOT_FOUND for a tag that isn't linked.
     */
    ChatMessage report(String code, ReportRequest request);

    /**
     * Starts a masked call: the provider rings the finder's number, then the owner's. Neither number is shown to the other.
     * 400 INVALID_MOBILE | INVALID_FINDER, 404 TAG_NOT_FOUND, 503 CALLING_UNAVAILABLE, 502 CALL_FAILED, 429 too many calls.
     */
    void call(String code, CallRequest request);
}
