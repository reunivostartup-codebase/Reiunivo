package com.reunivo.common.service;

import java.time.Duration;

/** Limits how often a key (an address, an account, a finder) may call. Calls over the limit get 429 TOO_MANY_REQUESTS. */
public interface RateLimiter {

    /** Counts one call for this key. Throws TOO_MANY_REQUESTS when the key already used up its calls in the window. */
    void check(String key, int max, Duration window);

    /** Forgets every counter. Used by tests. */
    void reset();
}
