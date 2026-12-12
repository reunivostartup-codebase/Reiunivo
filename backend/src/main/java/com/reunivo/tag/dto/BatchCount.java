package com.reunivo.tag.dto;

/** One admin's batch: how many codes are still in it (deleted ones are gone), and how many of those are in use. */
public record BatchCount(String createdBy, String batch, long codes, long inUse) {
}
