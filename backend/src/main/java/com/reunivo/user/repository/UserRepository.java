package com.reunivo.user.repository;

import com.reunivo.user.entity.Role;
import com.reunivo.user.entity.User;
import java.util.List;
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

    private static final String SELECT = "SELECT id, name, email, mobile, password_hash, role, can_generate FROM users ";

    /** Turns one database row into a User. */
    private static final RowMapper<User> TO_USER = (row, rowNumber) -> new User(
            row.getString("id"),
            row.getString("name"),
            row.getString("email"),
            row.getString("mobile"),
            row.getString("password_hash"),
            Role.valueOf(row.getString("role")),
            row.getBoolean("can_generate"));

    private final JdbcTemplate jdbc;

    public UserRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** The account with this id, if any. */
    public Optional<User> findById(String id) {
        return jdbc.query(SELECT + "WHERE id = ?", TO_USER, id).stream().findFirst();
    }

    /** The account with this (lower-case) email, if any. */
    public Optional<User> findByEmail(String email) {
        return jdbc.query(SELECT + "WHERE email = ?", TO_USER, email).stream().findFirst();
    }

    /** The account with this mobile number, if any. */
    public Optional<User> findByMobile(String mobile) {
        return jdbc.query(SELECT + "WHERE mobile = ?", TO_USER, mobile).stream().findFirst();
    }

    /** Everyone, admins first, then by name. For the super admin's Team page. */
    public List<User> findAll() {
        return jdbc.query(SELECT + "ORDER BY CASE WHEN role = 'ADMIN' THEN 0 ELSE 1 END, name", TO_USER);
    }

    /** Makes the account an admin or a normal user. */
    public void setRole(String id, Role role) {
        jdbc.update("UPDATE users SET role = ? WHERE id = ?", role.name(), id);
    }

    /** Switches an admin's QR generation on or off. */
    public void setCanGenerate(String id, boolean canGenerate) {
        jdbc.update("UPDATE users SET can_generate = ? WHERE id = ?", canGenerate, id);
    }

    /** Removes the account. Its tags must be released first (tags.owner_id refers to it); push subscriptions go with it. */
    public void delete(String id) {
        jdbc.update("DELETE FROM users WHERE id = ?", id);
    }

    /** Changes the name, email (lower-case) and mobile. Throws DuplicateKeyException if the email or mobile is taken. */
    public void updateProfile(String id, String name, String email, String mobile) {
        jdbc.update("UPDATE users SET name = ?, email = ?, mobile = ? WHERE id = ?", name, email, mobile, id);
    }

    /** Replaces the password hash. */
    public void setPasswordHash(String id, String passwordHash) {
        jdbc.update("UPDATE users SET password_hash = ? WHERE id = ?", passwordHash, id);
    }

    /** How many accounts exist (DemoDataSeeder only seeds an empty database). */
    public long count() {
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM users", Long.class);
        return total == null ? 0 : total;
    }

    /** Throws DuplicateKeyException if the email or mobile is already taken (the table has unique rules for both). */
    public void insert(User user) {
        jdbc.update(
                "INSERT INTO users (id, name, email, mobile, password_hash, role, can_generate) VALUES (?, ?, ?, ?, ?, ?, ?)",
                user.id(), user.name(), user.email(), user.mobile(), user.passwordHash(), user.role().name(), user.canGenerate());
    }
}
