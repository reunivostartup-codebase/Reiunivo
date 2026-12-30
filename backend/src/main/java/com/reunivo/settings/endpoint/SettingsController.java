package com.reunivo.settings.endpoint;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.reunivo.auth.service.AuthService;
import com.reunivo.settings.dto.SettingsBody;
import com.reunivo.settings.service.SettingsService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Collections;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Print Studio settings, stored as JSON: "lostfound" (what finders see), "design" (artwork layout), "print" (sheet
 * setup), "printJobs" (Print History/drafts).
 * Anyone may read them, because the finder page needs "lostfound" and none of them is private. Only admins change them.
 */
@RestController
public class SettingsController {

    private final SettingsService settings;
    private final AuthService auth;

    public SettingsController(SettingsService settings, AuthService auth) {
        this.settings = settings;
        this.auth = auth;
    }

    /** GET /api/settings/{name} -> { value } (null when never saved, so the app uses its defaults). */
    @GetMapping("/api/settings/{name}")
    public Map<String, Object> get(@PathVariable String name) throws JsonProcessingException {
        return Collections.singletonMap("value", settings.get(name));
    }

    /** PUT /api/settings/{name} (admin) { value } -> { value }. The value must be a JSON object. */
    @PutMapping("/api/settings/{name}")
    public Map<String, Object> put(@PathVariable String name, @RequestBody SettingsBody body, HttpServletRequest request)
            throws JsonProcessingException {
        auth.requireAdmin(request);
        settings.save(name, body);
        return Map.of("value", body.value());
    }
}
