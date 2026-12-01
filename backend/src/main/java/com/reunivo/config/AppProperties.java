package com.reunivo.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The "rv:" settings from application.yml, as a Java object. */
@ConfigurationProperties(prefix = "rv")
public record AppProperties(
        @DefaultValue("false") boolean seedDemoData,
        @DefaultValue("") String threadSecret,
        @DefaultValue("http://localhost:5173") List<String> allowedOrigins,
        @DefaultValue RateLimits rateLimit) {

    /** How many calls are allowed (see RateLimiter). */
    public record RateLimits(
            @DefaultValue("10") int loginAttempts,
            @DefaultValue("30") int chatMessages,
            @DefaultValue("60") int publicRequests) {
    }
}
