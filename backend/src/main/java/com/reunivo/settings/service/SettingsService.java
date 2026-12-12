package com.reunivo.settings.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.reunivo.settings.dto.SettingsBody;

/**
 * Print Studio settings, stored as JSON: "lostfound" (what finders see), "design" (artwork layout), "print" (sheet setup).
 * Anyone may read them; only admins change them (the endpoint checks that).
 */
public interface SettingsService {

    /** The saved value, or null when never saved (so the app uses its defaults). 404 NOT_FOUND for an unknown name. */
    JsonNode get(String name) throws JsonProcessingException;

    /** Saves the value, which must be a JSON object of a sensible size. 404 for an unknown name, 400 for a bad value. */
    void save(String name, SettingsBody body) throws JsonProcessingException;
}
