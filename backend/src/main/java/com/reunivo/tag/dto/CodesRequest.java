package com.reunivo.tag.dto;

import java.util.List;

/** A list of record codes (at most 500). */
public record CodesRequest(List<String> codes) {
}
