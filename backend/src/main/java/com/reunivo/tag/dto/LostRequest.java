package com.reunivo.tag.dto;

/** true: the item is lost. false: it is back with the owner. */
public record LostRequest(boolean lost) {
}
