package com.reunivo.push.dto;

import java.util.Map;

/** What PushManager.subscribe() gives the browser: { endpoint, keys: { p256dh, auth } }. */
public record SubscribeRequest(String endpoint, Map<String, String> keys) {
}
