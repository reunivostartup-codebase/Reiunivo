package com.reunivo.push.dto;

/** What the service worker shows: title, text, and the page to open on tap. tag groups alerts per item. */
public record Alert(String title, String body, String url, String tag) {
}
