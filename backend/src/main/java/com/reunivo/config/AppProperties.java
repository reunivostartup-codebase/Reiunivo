package com.reunivo.config;

import java.util.List;
import java.util.Locale;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/** The "rv:" settings from application.yml, as a Java object. */
@ConfigurationProperties(prefix = "rv")
public record AppProperties(
        @DefaultValue("false") boolean seedDemoData,
        @DefaultValue("") String threadSecret,
        @DefaultValue("http://localhost:5173") List<String> allowedOrigins,
        @DefaultValue RateLimits rateLimit,
        @DefaultValue Admin admin,
        @DefaultValue("") String superAdminEmail,
        @DefaultValue Push push,
        @DefaultValue Calling calling,
        @DefaultValue ShortLinks shortLinks) {

    /**
     * The short link printed under each QR (see ShortLinks), made with the free x.gd shortener so it is at most
     * 11 characters, e.g. x.gd/k7m2qx. siteUrl: the site's address the links lead to (<siteUrl>/s/<short code>);
     * empty turns short links off. createUrl: the shortener's "make a link" address, with {url}, {slug} and {key}
     * filled in; it may answer with the new link as plain text or as JSON { "shorturl": … }. apiKey: the shortener's
     * API key (x.gd: a free key from x.gd/en/developer), never logged; links are off while createUrl needs one and
     * it is empty. slugLength: the characters after the shortener's domain (x.gd's minimum is 6).
     * pauseMillis: the wait between two links made in the background.
     */
    public record ShortLinks(
            @DefaultValue("") String siteUrl,
            @DefaultValue("https://xgd.io/V1/shorten?url={url}&shortid={slug}&key={key}&analytics=false") String createUrl,
            @DefaultValue("") String apiKey,
            @DefaultValue("6") int slugLength,
            @DefaultValue("20000") long pauseMillis) {

        /** True when short links should be made. */
        public boolean isConfigured() {
            return !siteUrl.isBlank() && !createUrl.isBlank() && slugLength > 0 && (!createUrl.contains("{key}") || !apiKey.isBlank());
        }
    }

    /**
     * Masked calls between a finder and an owner. provider: "none" (off), "log" (pretends to connect and only logs:
     * for local runs) or "exotel" (a real bridged call through Exotel; both people see only the Exotel number).
     */
    public record Calling(
            @DefaultValue("none") String provider,
            @DefaultValue("600") int timeLimitSeconds,
            @DefaultValue Exotel exotel) {
    }

    /** Exotel account settings (Exotel dashboard, API settings). callerId is the ExoPhone (virtual number) both sides see. */
    public record Exotel(
            @DefaultValue("") String sid,
            @DefaultValue("") String apiKey,
            @DefaultValue("") String apiToken,
            @DefaultValue("api.exotel.com") String subdomain,
            @DefaultValue("") String callerId) {

        /** True when every value needed to place a call is set. */
        public boolean isConfigured() {
            return !sid.isBlank() && !apiKey.isBlank() && !apiToken.isBlank() && !subdomain.isBlank() && !callerId.isBlank();
        }
    }

    /** Web Push (scan alerts). The VAPID key pair (base64url) and a contact address push services may use. */
    public record Push(
            @DefaultValue("") String publicKey,
            @DefaultValue("") String privateKey,
            @DefaultValue("mailto:support@reunivo.app") String subject) {
    }

    /**
     * The super admin's email: rv.super-admin-email, or the first admin's email when that isn't set. Lower case.
     * Empty when neither is set, and then nobody is the super admin (see AuthService.isSuperAdmin).
     */
    public String superAdmin() {
        String email = superAdminEmail.isBlank() ? admin.email() : superAdminEmail;
        return email.trim().toLowerCase(Locale.ROOT);
    }

    /** The first admin account, created at start-up when all three of email, mobile and password are set. */
    public record Admin(
            @DefaultValue("Admin") String name,
            @DefaultValue("") String email,
            @DefaultValue("") String mobile,
            @DefaultValue("") String password) {

        /** True when email, mobile and password are all set, so AdminBootstrap may create the account. */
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
