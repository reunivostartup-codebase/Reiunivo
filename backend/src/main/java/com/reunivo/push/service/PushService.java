package com.reunivo.push.service;

/**
 * Scan alerts on the owner's phone (Web Push). Browsers subscribe through PushController; when a finder scans a tag
 * or writes, the owner's browsers get an encrypted push. Sending never blocks or fails the finder's request.
 */
public interface PushService {

    /** The key browsers subscribe with (applicationServerKey). */
    String publicKey();

    /** Saves a browser for this user. 400 for an address that isn't a known push service or keys that are missing. */
    void subscribe(String userId, String endpoint, String p256dh, String auth);

    /** Stops alerts to this browser. Only the user's own browsers can be removed; unknown ones are ignored. */
    void unsubscribe(String userId, String endpoint);

    /** A finder scanned the tag. Rate limited per tag, so repeated scans don't flood the owner's phone. */
    void scanned(String ownerId, String code, String itemName, String place);

    /** A finder wrote to the owner. */
    void messaged(String ownerId, String code, String itemName, String finderName, String text);
}
