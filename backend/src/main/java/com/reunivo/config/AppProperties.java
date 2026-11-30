package com.reunivo.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** Settings under "rv." in application.yml. */
@ConfigurationProperties(prefix = "rv")
public record AppProperties(
        @DefaultValue("true") boolean seedDemoData,
        @DefaultValue("") String threadSecret,
        @DefaultValue("http://localhost:5173") List<String> allowedOrigins,
        @DefaultValue RateLimits rateLimit) {

    public record RateLimits(
            @DefaultValue("10") int loginAttempts,
            @DefaultValue("30") int chatMessages,
            @DefaultValue("60") int publicRequests) {
    }
}
