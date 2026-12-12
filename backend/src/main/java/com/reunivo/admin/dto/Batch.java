package com.reunivo.admin.dto;

/** One batch an admin generated. codes: still in inventory (deleted ones are gone). inUse: linked to an item. */
public record Batch(String batch, long codes, long inUse) {
}
