package com.reunivo.chat;

import com.reunivo.auth.AuthService;
import jakarta.servlet.http.HttpServletRequest;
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

@RestController
@RequestMapping("/api/chats")
public class ChatController {

    public record MessagesResponse(List<ChatMessage> messages) {
    }

    public record MessageResponse(ChatMessage message) {
    }

    private final ChatService chat;
    private final AuthService auth;

    public ChatController(ChatService chat, AuthService auth) {
        this.chat = chat;
        this.auth = auth;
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
    public MessageResponse send(@PathVariable String code, @RequestBody ChatService.SendInput body, HttpServletRequest request) {
        return new MessageResponse(chat.send(code, body, auth.current(request)));
    }
}
