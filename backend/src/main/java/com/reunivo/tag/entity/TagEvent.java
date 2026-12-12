package com.reunivo.tag.entity;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;

/**
 * Something that happened to a tag: a "scan" (a finder opened the page) or a "message" (a finder left a note).
 * A scan has no finder name or text, so those are left out of the JSON when they are null.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record TagEvent(String type, Instant at, String place, String finder, String text) {
}
