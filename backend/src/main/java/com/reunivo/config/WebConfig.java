package com.reunivo.config;

import com.fasterxml.jackson.core.StreamReadConstraints;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Shared web set-up: password hashing, request size limit and CORS. */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    /**
     * The largest JSON request body we read, in characters. The biggest real one is a Print Studio setting
     * (up to 600,000 characters, see SettingsServiceImpl). Without a limit, anyone could send a huge body and
     * the server would read all of it into memory before any login check runs.
     */
    static final int MAX_JSON_CHARS = 2_000_000;

    private final AppProperties props;

    public WebConfig(AppProperties props) {
        this.props = props;
    }

    /** Passwords are stored only as BCrypt hashes. */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /** Bigger request bodies are refused with 400 INVALID_REQUEST (see GlobalExceptionHandler). */
    @Bean
    public Jackson2ObjectMapperBuilderCustomizer requestSizeLimit() {
        return builder -> builder.postConfigurer(mapper -> mapper.getFactory().setStreamReadConstraints(
                StreamReadConstraints.builder().maxDocumentLength(MAX_JSON_CHARS).build()));
    }

    /** Lets the frontend call the API from another origin (not needed when it uses the Vite proxy). */
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        if (props.allowedOrigins().isEmpty()) {
            return;
        }
        registry.addMapping("/api/**")
                .allowedOrigins(props.allowedOrigins().toArray(new String[0]))
                .allowedMethods("GET", "POST", "PUT", "OPTIONS") // PUT: saving Print Studio settings
                .allowedHeaders("*")
                .allowCredentials(true);
    }
}
