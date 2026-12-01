package com.reunivo.user;

import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/**
 * Reads and writes the "users" table. A repository only talks to the database: no business rules here.
 * Email is always stored in lower-case, so callers pass it in lower-case.
 */
@Repository
public class UserRepository {

    private static final String SELECT = "SELECT id, name, email, mobile, password_hash, role FROM users ";

    /** Turns one database row into a User. */
    private static final RowMapper<User> TO_USER = (row, rowNumber) -> new User(
            row.getString("id"),
            row.getString("name"),
            row.getString("email"),
            row.getString("mobile"),
            row.getString("password_hash"),
            Role.valueOf(row.getString("role")));

    private final JdbcTemplate jdbc;

    public UserRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<User> findById(String id) {
        return jdbc.query(SELECT + "WHERE id = ?", TO_USER, id).stream().findFirst();
    }

    public Optional<User> findByEmail(String email) {
        return jdbc.query(SELECT + "WHERE email = ?", TO_USER, email).stream().findFirst();
    }

    public Optional<User> findByMobile(String mobile) {
        return jdbc.query(SELECT + "WHERE mobile = ?", TO_USER, mobile).stream().findFirst();
    }

    public long count() {
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM users", Long.class);
        return total == null ? 0 : total;
    }

    /** Throws DuplicateKeyException if the email or mobile is already taken (the table has unique rules for both). */
    public void insert(User user) {
        jdbc.update(
                "INSERT INTO users (id, name, email, mobile, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)",
                user.id(), user.name(), user.email(), user.mobile(), user.passwordHash(), user.role().name());
    }
}
