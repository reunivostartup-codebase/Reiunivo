package com.reunivo.tag.dto;

/** What the browser sends when it describes an item. It is checked and cleaned before use. */
public record ItemInput(String name, String category, String note) {
}
