package com.reunivo.chat.entity;

import java.time.Instant;

/**
 * One message in a conversation between a finder and the owner of a tag.
 * from: "finder" or "owner".
 * finderId: for the finder it is their own private id. For the owner it holds the thread id instead,
 *           because a finder's private id must never be shown to the owner.
 */
public record ChatMessage(String id, String code, String finderId, String from, String name, String text, Instant at) {
}
