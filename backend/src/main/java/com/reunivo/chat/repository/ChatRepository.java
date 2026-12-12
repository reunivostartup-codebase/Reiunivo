package com.reunivo.chat.repository;

import com.reunivo.chat.entity.ChatMessage;
import com.reunivo.common.util.Db;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Reads and writes the "chat_messages" table. No business rules here, only SQL. */
@Repository
public class ChatRepository {

    /** Turns one row into a ChatMessage. Both queries below return the same column names. */
    private static final RowMapper<ChatMessage> TO_MESSAGE = (row, rowNumber) -> new ChatMessage(
            row.getString("id"),
            row.getString("tag_code"),
            row.getString("finder_id"),
            row.getString("sender"),
            row.getString("name"),
            row.getString("text"),
            Db.instant(row, "created_at"));

    private final JdbcTemplate jdbc;

    public ChatRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** One finder's own conversation, oldest message first. */
    public List<ChatMessage> findForFinder(String code, String finderId) {
        return jdbc.query(
                "SELECT id, tag_code, finder_id, sender, name, text, created_at FROM chat_messages "
                        + "WHERE tag_code = ? AND finder_id = ? ORDER BY seq",
                TO_MESSAGE, code, finderId);
    }

    /**
     * Every conversation on a tag, oldest first, for the owner.
     * "thread_id AS finder_id" hands the owner the thread id, so the finder's private id never leaves the database.
     */
    public List<ChatMessage> findForOwner(String code) {
        return jdbc.query(
                "SELECT id, tag_code, thread_id AS finder_id, sender, name, text, created_at FROM chat_messages "
                        + "WHERE tag_code = ? ORDER BY seq",
                TO_MESSAGE, code);
    }

    /**
     * The owner's inbox: every conversation on every tag they own, oldest first. Like findForOwner, the owner
     * gets thread ids, never a finder's private id. Capped at the newest 2000 messages.
     */
    public List<ChatMessage> findForOwnerInbox(String ownerId) {
        List<ChatMessage> messages = new ArrayList<>(jdbc.query(
                "SELECT m.id, m.tag_code, m.thread_id AS finder_id, m.sender, m.name, m.text, m.created_at "
                        + "FROM chat_messages m JOIN tags t ON t.code = m.tag_code "
                        + "WHERE t.owner_id = ? AND t.status = 'active' ORDER BY m.seq DESC LIMIT 2000",
                TO_MESSAGE, ownerId));
        Collections.reverse(messages); // newest 2000, then oldest first
        return messages;
    }

    /** Finds which finder a thread id belongs to, so the owner can reply to that finder. */
    public Optional<String> findFinderIdByThread(String code, String threadId) {
        return jdbc.query(
                "SELECT finder_id FROM chat_messages WHERE tag_code = ? AND thread_id = ? LIMIT 1",
                (row, rowNumber) -> row.getString("finder_id"), code, threadId)
                .stream().findFirst();
    }

    /** Saves a message. message.finderId() must be the finder's real private id. */
    public void insert(ChatMessage message, String threadId) {
        jdbc.update(
                "INSERT INTO chat_messages (id, tag_code, finder_id, thread_id, sender, name, text, created_at) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                message.id(), message.code(), message.finderId(), threadId, message.from(), message.name(), message.text(),
                Db.time(message.at()));
    }
}
