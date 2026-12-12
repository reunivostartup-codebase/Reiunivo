package com.reunivo.tag.dto;

/** What a finder page reports: a "scan" or a "message". */
public record EventInput(String type, String place, String finder, String text) {
}
