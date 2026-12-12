package com.reunivo.common.serviceimpl;

import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.common.service.RateLimiter;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * RateLimiter: a small fixed-window limiter, kept in memory (one server). Calls over the limit get 429 TOO_MANY_REQUESTS.
 * With several servers, move the counters to Redis or your gateway.
 */
@Service
public class RateLimiterImpl implements RateLimiter {

    private record Window(long resetAtMs, int count) {
    }

    private final Map<String, Window> windows = new HashMap<>();

    /** Counts one call for this key. Throws TOO_MANY_REQUESTS when the key already used up its calls in the window. */
    @Override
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
    @Override
    public synchronized void reset() {
        windows.clear();
    }
}
