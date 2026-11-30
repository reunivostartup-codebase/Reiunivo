package com.reunivo.chat;

/**
 * One message in a finder-owner conversation. A conversation (thread) is one tag plus one finder.
 * from is "finder" or "owner". finderId is the finder's private id; the owner only ever sees a one-way
 * thread id in its place (see ThreadIds).
 */
public record ChatMessage(String id, String code, String finderId, String from, String name, String text, String at) {

    public ChatMessage withFinderId(String newFinderId) {
        return new ChatMessage(id, code, newFinderId, from, name, text, at);
    }
}
