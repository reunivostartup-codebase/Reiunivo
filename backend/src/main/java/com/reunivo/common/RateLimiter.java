package com.reunivo.common;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Small fixed-window limiter, kept in memory (one server). Calls over the limit get 429 TOO_MANY_REQUESTS.
 * With several servers, move the counters to Redis or your gateway.
 */
@Component
public class RateLimiter {

    private record Window(long resetAtMs, int count) {
    }

    private final Map<String, Window> windows = new HashMap<>();

    /** Counts one call for this key. Throws TOO_MANY_REQUESTS when the key already used up its calls in the window. */
    public synchronized void check(String key, int max, Duration window) {
        long now = System.currentTimeMillis();
        if (windows.size() > 10_000) {
            windows.values().removeIf(w -> w.resetAtMs() <= now); // keep memory bounded
        }
        Window current = windows.get(key);
        if (current == null || current.resetAtMs() <= now) {
            current = new Window(now + window.toMillis(), 0);
        }
        if (current.count() >= max) {
            windows.put(key, current);
            throw new ApiException(ErrorCode.TOO_MANY_REQUESTS);
        }
        windows.put(key, new Window(current.resetAtMs(), current.count() + 1));
    }

    /** Forgets every counter. Used by tests. */
    public synchronized void reset() {
        windows.clear();
    }
}
