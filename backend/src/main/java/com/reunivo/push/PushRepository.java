package com.reunivo.push;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Reads and writes the "push_subscriptions" table. No business rules here, only SQL. */
@Repository
public class PushRepository {

    /** One browser that wants scan alerts. */
    public record Subscription(String endpoint, String userId, String p256dh, String auth) {
    }

    private final JdbcTemplate jdbc;

    public PushRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Saves the browser, or moves it to this user (one browser can belong to one person at a time). */
    public void save(Subscription s) {
        jdbc.update("DELETE FROM push_subscriptions WHERE endpoint = ?", s.endpoint());
        jdbc.update("INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth) VALUES (?, ?, ?, ?)",
                s.endpoint(), s.userId(), s.p256dh(), s.auth());
    }

    /** Every browser this person subscribed. */
    public List<Subscription> findByUser(String userId) {
        return jdbc.query("SELECT endpoint, user_id, p256dh, auth FROM push_subscriptions WHERE user_id = ?",
                (row, n) -> new Subscription(row.getString("endpoint"), row.getString("user_id"), row.getString("p256dh"), row.getString("auth")),
                userId);
    }

    /** Only the owner may remove their browser. */
    public void delete(String endpoint, String userId) {
        jdbc.update("DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?", endpoint, userId);
    }

    /** The push service said the browser is gone (unsubscribed or expired). */
    public void deleteGone(String endpoint) {
        jdbc.update("DELETE FROM push_subscriptions WHERE endpoint = ?", endpoint);
    }
}
