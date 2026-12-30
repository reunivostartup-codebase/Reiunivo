package com.reunivo.settings.serviceimpl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.settings.dto.SettingsBody;
import com.reunivo.settings.repository.SettingsRepository;
import com.reunivo.settings.service.SettingsService;
import java.util.Set;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/** SettingsService: checks the name and value, and saves the JSON text. */
@Service
public class SettingsServiceImpl implements SettingsService {

    // "printJobs": { drafts: [...] } — saved/printed Print Setup jobs (Print History), per the admin panel V2 brief.
    private static final Set<String> NAMES = Set.of("lostfound", "design", "print", "printJobs");
    private static final int MAX_CHARS = 600_000; // room for one small uploaded graphic

    private final SettingsRepository settings;
    private final ObjectMapper json;

    public SettingsServiceImpl(SettingsRepository settings, ObjectMapper json) {
        this.settings = settings;
        this.json = json;
    }

    @Override
    public JsonNode get(String name) throws JsonProcessingException {
        check(name);
        String saved = settings.findValue(name).orElse(null);
        return saved == null ? null : json.readTree(saved);
    }

    /** No transaction on purpose: on PostgreSQL a failed INSERT spoils the rest of a transaction, and the retry below needs to run. */
    @Override
    public void save(String name, SettingsBody body) throws JsonProcessingException {
        check(name);
        if (body == null || body.value() == null || !body.value().isObject()) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        String text = json.writeValueAsString(body.value());
        if (text.length() > MAX_CHARS) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        if (settings.update(name, text) == 0) {
            try {
                settings.insert(name, text);
            } catch (DuplicateKeyException e) {
                settings.update(name, text); // another admin saved this setting for the first time at the same moment
            }
        }
    }

    /** Only the three known names exist; anything else is 404. */
    private static void check(String name) {
        if (!NAMES.contains(name)) {
            throw new ApiException(ErrorCode.NOT_FOUND);
        }
    }
}
