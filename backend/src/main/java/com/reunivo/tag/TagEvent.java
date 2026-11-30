package com.reunivo.tag;

import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Something that happened to a tag: a "scan" (a finder opened it) or a "message" (a finder wrote the first note).
 * Fields that don't apply (finder and text on a scan) are left out of the JSON.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record TagEvent(String type, String at, String place, String finder, String text) {
}
