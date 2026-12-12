package com.reunivo.tag.dto;

import java.util.List;

/** The lines of a new batch: [{ size, qty }]. */
public record GenerateRequest(List<BatchLine> lines) {
}
