package com.reunivo.settings;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.reunivo.auth.AuthService;
import com.reunivo.common.ApiException;
import com.reunivo.common.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Collections;
import java.util.Map;
import java.util.Set;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Print Studio settings, stored as JSON: "lostfound" (what finders see), "design" (artwork layout), "print" (sheet setup).
 * Anyone may read them, because the finder page needs "lostfound" and none of them is private. Only admins change them.
 */
@RestController
public class SettingsController {

    private static final Set<String> NAMES = Set.of("lostfound", "design", "print");
    private static final int MAX_CHARS = 600_000; // room for one small uploaded graphic

    /** { value }: the setting as a JSON object. */
    public record SettingsBody(JsonNode value) {
    }

    private final JdbcTemplate jdbc;
    private final AuthService auth;
    private final ObjectMapper json;

    public SettingsController(JdbcTemplate jdbc, AuthService auth, ObjectMapper json) {
        this.jdbc = jdbc;
        this.auth = auth;
        this.json = json;
    }

    /** GET /api/settings/{name} -> { value } (null when never saved, so the app uses its defaults). */
    @GetMapping("/api/settings/{name}")
    public Map<String, Object> get(@PathVariable String name) throws JsonProcessingException {
        check(name);
        String saved = jdbc.queryForList("SELECT value_json FROM app_settings WHERE name = ?", String.class, name)
                .stream().findFirst().orElse(null);
        return Collections.singletonMap("value", saved == null ? null : json.readTree(saved));
    }

    /**
     * PUT /api/settings/{name} (admin) { value } -> { value }. The value must be a JSON object.
     * No transaction on purpose: on PostgreSQL a failed INSERT spoils the rest of a transaction, and the retry below needs to run.
     */
    @PutMapping("/api/settings/{name}")
    public Map<String, Object> put(@PathVariable String name, @RequestBody SettingsBody body, HttpServletRequest request)
            throws JsonProcessingException {
        auth.requireAdmin(request);
        check(name);
        if (body == null || body.value() == null || !body.value().isObject()) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        String text = json.writeValueAsString(body.value());
        if (text.length() > MAX_CHARS) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        String update = "UPDATE app_settings SET value_json = ?, updated_at = CURRENT_TIMESTAMP WHERE name = ?";
        if (jdbc.update(update, text, name) == 0) {
            try {
                jdbc.update("INSERT INTO app_settings (name, value_json) VALUES (?, ?)", name, text);
            } catch (DuplicateKeyException e) {
                jdbc.update(update, text, name); // another admin saved this setting for the first time at the same moment
            }
        }
        return Map.of("value", body.value());
    }

    /** Only the three known names exist; anything else is 404. */
    private static void check(String name) {
        if (!NAMES.contains(name)) {
            throw new ApiException(ErrorCode.NOT_FOUND);
        }
    }
}
