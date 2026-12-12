package com.reunivo.tag.dto;

/** One line of a batch: a product size and how many codes. */
public record BatchLine(String size, int qty) {
}
