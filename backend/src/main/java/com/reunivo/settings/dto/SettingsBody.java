package com.reunivo.settings.dto;

import com.fasterxml.jackson.databind.JsonNode;

/** { value }: the setting as a JSON object. */
public record SettingsBody(JsonNode value) {
}
