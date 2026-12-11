package com.reunivo.push;

import com.reunivo.auth.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Scan alerts: the browser asks for the server key, subscribes, and can unsubscribe. */
@RestController
@RequestMapping("/api/push")
public class PushController {

    /** What PushManager.subscribe() gives the browser: { endpoint, keys: { p256dh, auth } }. */
    public record SubscribeRequest(String endpoint, Map<String, String> keys) {
    }

    /** The browser to stop alerting. */
    public record UnsubscribeRequest(String endpoint) {
    }

    private final PushService push;
    private final AuthService auth;

    public PushController(PushService push, AuthService auth) {
        this.push = push;
        this.auth = auth;
    }

    /** GET /api/push/key -> { key } (public): the server key browsers subscribe with. */
    @GetMapping("/key")
    public Map<String, String> key() {
        return Map.of("key", push.publicKey());
    }

    /** POST /api/push/subscribe (logged in) -> 201. This browser now gets the user's scan alerts. */
    @PostMapping("/subscribe")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Boolean> subscribe(@RequestBody SubscribeRequest body, HttpServletRequest request) {
        Map<String, String> keys = body.keys() == null ? Map.of() : body.keys();
        push.subscribe(auth.require(request).id(), body.endpoint(), keys.get("p256dh"), keys.get("auth"));
        return Map.of("ok", true);
    }

    /** POST /api/push/unsubscribe (logged in) { endpoint } -> 200. */
    @PostMapping("/unsubscribe")
    public Map<String, Boolean> unsubscribe(@RequestBody UnsubscribeRequest body, HttpServletRequest request) {
        push.unsubscribe(auth.require(request).id(), body.endpoint());
        return Map.of("ok", true);
    }
}
