package com.reunivo.tag.dto;

/** The owner is always the logged-in user, so the browser does not send one. */
public record ActivateRequest(String code, ItemInput item) {
}
