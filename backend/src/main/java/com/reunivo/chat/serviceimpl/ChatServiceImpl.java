package com.reunivo.chat.serviceimpl;

import com.reunivo.chat.dto.SendInput;
import com.reunivo.chat.entity.ChatMessage;
import com.reunivo.chat.repository.ChatRepository;
import com.reunivo.chat.service.ChatService;
import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.common.service.RateLimiter;
import com.reunivo.common.util.Validators;
import com.reunivo.config.AppProperties;
import com.reunivo.push.service.PushService;
import com.reunivo.tag.entity.Tag;
import com.reunivo.tag.service.TagService;
import com.reunivo.user.entity.User;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** ChatService: finder-owner chat, with the rules listed on the interface. */
@Service
public class ChatServiceImpl implements ChatService {

    private static final int TEXT_MAX = 1000;
    private static final int NAME_MAX = 40;
    private static final Duration ONE_MINUTE = Duration.ofMinutes(1);

    private final ChatRepository messages;
    private final TagService tags;
    private final ThreadIds threadIds;
    private final RateLimiter limiter;
    private final AppProperties props;
    private final PushService push;

    public ChatServiceImpl(ChatRepository messages, TagService tags, ThreadIds threadIds, RateLimiter limiter, AppProperties props, PushService push) {
        this.messages = messages;
        this.tags = tags;
        this.threadIds = threadIds;
        this.limiter = limiter;
        this.props = props;
        this.push = push;
    }

    /** With a finderId: that finder's own conversation. Without one: all conversations, for the tag's owner. */
    @Override
    public List<ChatMessage> list(String code, String finderId, Optional<User> user) {
        Tag tag = linkedTag(code);
        if (finderId != null) {
            return messages.findForFinder(tag.code(), checkedFinderId(finderId));
        }
        requireOwner(tag, user);
        return messages.findForOwner(tag.code());
    }

    /** Every conversation across the logged-in owner's tags (401 when nobody is logged in). */
    @Override
    public List<ChatMessage> inbox(Optional<User> user) {
        User owner = user.orElseThrow(() -> new ApiException(ErrorCode.UNAUTHORIZED));
        return messages.findForOwnerInbox(owner.id());
    }

    /** Saves a message and returns it the way the sender should see it. */
    @Override
    public ChatMessage send(String code, SendInput input, Optional<User> user) {
        Tag tag = linkedTag(code);

        String text = Validators.clean(input.text());
        if (text.isEmpty()) {
            throw new ApiException(ErrorCode.MESSAGE_EMPTY);
        }
        if (text.length() > TEXT_MAX) {
            throw new ApiException(ErrorCode.MESSAGE_TOO_LONG);
        }

        if ("finder".equals(input.from())) {
            return sendAsFinder(tag, input, text);
        }
        if ("owner".equals(input.from())) {
            return sendAsOwner(tag, input, text, user);
        }
        throw new ApiException(ErrorCode.INVALID_SENDER);
    }

    // ---- the two kinds of sender --------------------------------------------------------------------------

    private ChatMessage sendAsFinder(Tag tag, SendInput input, String text) {
        String finderId = checkedFinderId(input.finderId());
        limit("finder:" + finderId);

        String name = Validators.truncate(Validators.clean(input.name()), NAME_MAX);
        ChatMessage message = new ChatMessage(newId(), tag.code(), finderId, "finder", name, text, Instant.now());
        messages.insert(message, threadIds.of(finderId));
        push.messaged(tag.ownerId(), tag.code(), TagService.itemName(tag), name, text); // the owner's phone gets the message
        return message;
    }

    private ChatMessage sendAsOwner(Tag tag, SendInput input, String text, Optional<User> user) {
        User owner = requireOwner(tag, user);
        limit("owner:" + owner.id());

        // The owner only knows the thread id. Find which finder it belongs to.
        String finderId = messages.findFinderIdByThread(tag.code(), input.to())
                .orElseThrow(() -> new ApiException(ErrorCode.UNKNOWN_THREAD));

        String threadId = threadIds.of(finderId);
        ChatMessage saved = new ChatMessage(newId(), tag.code(), finderId, "owner", "", text, Instant.now());
        messages.insert(saved, threadId);
        // Show the owner the thread id, never the finder's private id.
        return new ChatMessage(saved.id(), saved.code(), threadId, saved.from(), saved.name(), saved.text(), saved.at());
    }

    // ---- small helpers ------------------------------------------------------------------------------------

    /** Chat only exists for linked tags. Anything else is TAG_NOT_FOUND. */
    private Tag linkedTag(String code) {
        Tag tag = tags.get(code);
        if (!tag.isActive()) {
            throw new ApiException(ErrorCode.TAG_NOT_FOUND);
        }
        return tag;
    }

    private static String checkedFinderId(String finderId) {
        if (!Validators.isFinderId(finderId)) {
            throw new ApiException(ErrorCode.INVALID_FINDER);
        }
        return finderId;
    }

    /** 401 when nobody is logged in, 403 when the tag belongs to someone else. */
    private static User requireOwner(Tag tag, Optional<User> user) {
        User loggedIn = user.orElseThrow(() -> new ApiException(ErrorCode.UNAUTHORIZED));
        if (!loggedIn.id().equals(tag.ownerId())) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        return loggedIn;
    }

    private void limit(String who) {
        limiter.check("chat:" + who, props.rateLimit().chatMessages(), ONE_MINUTE);
    }

    private static String newId() {
        return UUID.randomUUID().toString();
    }
}
