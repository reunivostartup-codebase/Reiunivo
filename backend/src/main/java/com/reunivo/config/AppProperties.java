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
        @DefaultValue RateLimits rateLimit,
        @DefaultValue Admin admin) {

    /** The first admin account, created at start-up when all three of email, mobile and password are set. */
    public record Admin(
            @DefaultValue("Admin") String name,
            @DefaultValue("") String email,
            @DefaultValue("") String mobile,
            @DefaultValue("") String password) {

        public boolean isConfigured() {
            return !email.isBlank() && !mobile.isBlank() && !password.isBlank();
        }
    }

    /** How many calls are allowed (see RateLimiter). */
    public record RateLimits(
            @DefaultValue("10") int loginAttempts,
            @DefaultValue("30") int chatMessages,
            @DefaultValue("60") int publicRequests) {
    }
}
