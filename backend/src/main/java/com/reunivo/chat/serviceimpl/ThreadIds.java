package com.reunivo.chat.serviceimpl;

import com.reunivo.config.AppProperties;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Turns a finder's private id into a thread id the owner can use to reply. It is a keyed one-way hash (HMAC),
 * so the owner can't work backwards to the finder's id, and the finder's id is never sent to the owner.
 */
@Component
public class ThreadIds {

    private static final Logger log = LoggerFactory.getLogger(ThreadIds.class);

    private final byte[] secret;

    public ThreadIds(AppProperties props) {
        if (props.threadSecret().isBlank()) {
            log.warn("rv.thread-secret is not set: using a random one, so thread ids change after a restart. Set RV_THREAD_SECRET in production.");
            secret = new byte[32];
            new SecureRandom().nextBytes(secret);
        } else {
            secret = props.threadSecret().getBytes(StandardCharsets.UTF_8);
        }
    }

    /** The thread id for this finder: "t-" plus 16 hex characters. Always the same for the same finder and secret. */
    public String of(String finderId) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            byte[] hash = mac.doFinal(finderId.getBytes(StandardCharsets.UTF_8));
            return "t-" + HexFormat.of().formatHex(hash, 0, 8);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e); // HmacSHA256 always exists on a normal JVM
        }
    }
}
