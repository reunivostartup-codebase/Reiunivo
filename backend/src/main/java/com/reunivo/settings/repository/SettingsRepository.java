package com.reunivo.settings.repository;

import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Reads and writes the "app_settings" table. No business rules here, only SQL. */
@Repository
public class SettingsRepository {

    private final JdbcTemplate jdbc;

    public SettingsRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** The saved JSON text of this setting, if it was ever saved. */
    public Optional<String> findValue(String name) {
        return jdbc.queryForList("SELECT value_json FROM app_settings WHERE name = ?", String.class, name).stream().findFirst();
    }

    /** Replaces the saved value. Returns how many rows changed (0 when the setting was never saved). */
    public int update(String name, String valueJson) {
        return jdbc.update("UPDATE app_settings SET value_json = ?, updated_at = CURRENT_TIMESTAMP WHERE name = ?", valueJson, name);
    }

    /** Saves a setting for the first time. Throws DuplicateKeyException if it already exists. */
    public void insert(String name, String valueJson) {
        jdbc.update("INSERT INTO app_settings (name, value_json) VALUES (?, ?)", name, valueJson);
    }
}
