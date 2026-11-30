package com.reunivo.chat;

import java.util.List;

/**
 * Where chat messages are stored. Today: InMemoryChatRepository. To use your database, implement this interface
 * (see backend/README.md, "Connect your database").
 */
public interface ChatRepository {

    /** Every message for a tag (all its threads), oldest first. */
    List<ChatMessage> findByCode(String code);

    ChatMessage save(ChatMessage message);
}
