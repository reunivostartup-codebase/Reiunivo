package com.reunivo.chat;

import com.reunivo.common.ApiException;
import com.reunivo.common.ErrorCode;
import com.reunivo.common.RateLimiter;
import com.reunivo.common.Validators;
import com.reunivo.config.AppProperties;
import com.reunivo.tag.Tag;
import com.reunivo.tag.TagService;
import com.reunivo.user.User;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

/**
 * Finder-owner chat. Rules enforced here (never trust the browser):
 * a finder reads and writes only their own thread; only the tag's owner can read every thread or reply;
 * the server sets id, time and sender; text is cleaned and limited; chatting is rate limited.
 */
@Service
public class ChatService {

    static final int TEXT_MAX = 1000;
    static final int NAME_MAX = 40;
    private static final Duration MINUTE = Duration.ofMinutes(1);

    /** What the browser sends. finderId is for a finder; "to" (a thread id) is for an owner's reply. */
    public record SendInput(String from, String finderId, String to, String name, String text) {
    }

    private final ChatRepository messages;
    private final TagService tags;
    private final ThreadIds threads;
    private final RateLimiter limiter;
    private final AppProperties props;

    public ChatService(ChatRepository messages, TagService tags, ThreadIds threads, RateLimiter limiter, AppProperties props) {
        this.messages = messages;
        this.tags = tags;
        this.threads = threads;
        this.limiter = limiter;
        this.props = props;
    }

    /** Messages for a finder (their own thread) or, with no finderId, for the tag's owner (all threads). */
    public List<ChatMessage> list(String code, String finderId, Optional<User> user) {
        Tag tag = activeTag(code);
        if (finderId != null) {
            String id = requireFinderId(finderId);
            return messages.findByCode(tag.code()).stream().filter(m -> m.finderId().equals(id)).toList();
        }
        requireOwner(tag, user);
        return messages.findByCode(tag.code()).stream().map(m -> m.withFinderId(threads.of(m.finderId()))).toList();
    }

    /** Saves a message and returns it in the form the sender should see (an owner sees thread ids, not finder ids). */
    public ChatMessage send(String code, SendInput input, Optional<User> user) {
        Tag tag = activeTag(code);
        String text = Validators.clean(input.text());
        if (text.isEmpty()) {
            throw new ApiException(ErrorCode.MESSAGE_EMPTY);
        }
        if (text.length() > TEXT_MAX) {
            throw new ApiException(ErrorCode.MESSAGE_TOO_LONG);
        }

        String from = input.from();
        String finderId;
        String name = "";
        if ("finder".equals(from)) {
            finderId = requireFinderId(input.finderId());
            name = Validators.truncate(Validators.clean(input.name()), NAME_MAX);
            limit("finder:" + finderId);
        } else if ("owner".equals(from)) {
            User owner = requireOwner(tag, user);
            finderId = messages.findByCode(tag.code()).stream()
                    .map(ChatMessage::finderId)
                    .filter(id -> threads.of(id).equals(input.to()))
                    .findFirst()
                    .orElseThrow(() -> new ApiException(ErrorCode.UNKNOWN_THREAD));
            limit("owner:" + owner.id());
        } else {
            throw new ApiException(ErrorCode.INVALID_SENDER);
        }

        // The server decides the id and the time, whatever the browser claims.
        ChatMessage saved = messages.save(new ChatMessage(UUID.randomUUID().toString(), tag.code(), finderId, from, name, text, Instant.now().toString()));
        return "owner".equals(from) ? saved.withFinderId(threads.of(finderId)) : saved;
    }

    // ---- helpers -------------------------------------------------------------------------------------------

    /** Chat only exists for linked tags: 404 TAG_NOT_FOUND otherwise. */
    private Tag activeTag(String code) {
        Tag tag = tags.get(code);
        if (!tag.isActive()) {
            throw new ApiException(ErrorCode.TAG_NOT_FOUND);
        }
        return tag;
    }

    private static String requireFinderId(String finderId) {
        if (!Validators.isFinderId(finderId)) {
            throw new ApiException(ErrorCode.INVALID_FINDER);
        }
        return finderId;
    }

    /** 401 when nobody is logged in, 403 when it is someone else's tag. */
    private static User requireOwner(Tag tag, Optional<User> user) {
        User u = user.orElseThrow(() -> new ApiException(ErrorCode.UNAUTHORIZED));
        if (!u.id().equals(tag.ownerId())) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        return u;
    }

    private void limit(String key) {
        limiter.check("chat:" + key, props.rateLimit().chatMessages(), MINUTE);
    }
}
