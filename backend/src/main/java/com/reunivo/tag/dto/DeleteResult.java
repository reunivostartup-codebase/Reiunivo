package com.reunivo.tag.dto;

import java.util.List;

/** deleted: removed for good. kept: linked to an item, or not found. */
public record DeleteResult(List<String> deleted, List<String> kept) {
}
