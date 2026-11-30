package com.reunivo.chat;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

/** Keeps messages in memory in the order they arrived (lost on restart). Replaced by your database class under the "db" profile. */
@Repository
@Profile("!db")
public class InMemoryChatRepository implements ChatRepository {

    private final List<ChatMessage> messages = new CopyOnWriteArrayList<>();

    @Override
    public List<ChatMessage> findByCode(String code) {
        return messages.stream().filter(m -> m.code().equals(code)).toList();
    }

    @Override
    public ChatMessage save(ChatMessage message) {
        messages.add(message);
        return message;
    }
}
