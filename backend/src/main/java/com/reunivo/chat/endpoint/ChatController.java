package com.reunivo.chat.endpoint;

import com.reunivo.auth.service.AuthService;
import com.reunivo.chat.dto.MessageResponse;
import com.reunivo.chat.dto.MessagesResponse;
import com.reunivo.chat.dto.SendInput;
import com.reunivo.chat.service.ChatService;
import com.reunivo.common.service.RateLimiter;
import com.reunivo.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Finder-owner chat. Finders need no login; the owner is recognised by the session. Rules live in ChatService. */
@RestController
@RequestMapping("/api/chats")
public class ChatController {

    private final ChatService chat;
    private final AuthService auth;
    private final RateLimiter limiter;
    private final AppProperties props;

    public ChatController(ChatService chat, AuthService auth, RateLimiter limiter, AppProperties props) {
        this.chat = chat;
        this.auth = auth;
        this.limiter = limiter;
        this.props = props;
    }

    /** GET /api/chats (logged in) -> { messages }: the owner's inbox, every thread on every tag they own. */
    @GetMapping
    public MessagesResponse inbox(HttpServletRequest request) {
        return new MessagesResponse(chat.inbox(auth.current(request)));
    }

    /**
     * GET /api/chats/{code}?finderId=... -> { messages }: a finder's own thread (no login).
     * GET /api/chats/{code} (logged in as the owner) -> every thread, with thread ids instead of finder ids.
     */
    @GetMapping("/{code}")
    public MessagesResponse list(@PathVariable String code, @RequestParam(required = false) String finderId, HttpServletRequest request) {
        return new MessagesResponse(chat.list(code, finderId, auth.current(request)));
    }

    /** POST /api/chats/{code}/messages { from, finderId | to, name, text } -> 201 { message }. */
    @PostMapping("/{code}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse send(@PathVariable String code, @RequestBody SendInput body, HttpServletRequest request) {
        if ("finder".equals(body.from())) {
            // ChatService limits each finder id, but a finder id is made up by the browser. This per-address limit stops
            // someone flooding an owner (and their phone, through alerts) by using a new finder id for every message.
            limiter.check("chat-address:" + request.getRemoteAddr(), props.rateLimit().publicRequests(), Duration.ofMinutes(1));
        }
        return new MessageResponse(chat.send(code, body, auth.current(request)));
    }
}
