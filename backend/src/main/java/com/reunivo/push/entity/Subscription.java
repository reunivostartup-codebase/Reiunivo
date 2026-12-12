package com.reunivo.push.entity;

/** One browser that wants scan alerts. A row of the "push_subscriptions" table. */
public record Subscription(String endpoint, String userId, String p256dh, String auth) {
}
