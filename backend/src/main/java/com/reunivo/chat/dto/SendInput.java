package com.reunivo.chat.dto;

/** What the browser sends. A finder sends finderId. An owner's reply sends "to" (a thread id). */
public record SendInput(String from, String finderId, String to, String name, String text) {
}
