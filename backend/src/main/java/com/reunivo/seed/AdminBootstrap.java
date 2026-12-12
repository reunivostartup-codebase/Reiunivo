package com.reunivo.seed;

import com.reunivo.common.util.Validators;
import com.reunivo.config.AppProperties;
import com.reunivo.user.entity.Role;
import com.reunivo.user.entity.User;
import com.reunivo.user.repository.UserRepository;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates the first admin account, so nobody has to write SQL or make a password hash by hand.
 *
 * Set RV_ADMIN_EMAIL, RV_ADMIN_MOBILE and RV_ADMIN_PASSWORD (and optionally RV_ADMIN_NAME), then start the app.
 * If an account with that email already exists, nothing happens, so it is safe to leave the settings in place.
 * After the first start, remove RV_ADMIN_PASSWORD from your settings.
 */
@Component
@Order(2)
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);
    private static final int PASSWORD_MIN = 6;
    private static final int PASSWORD_MAX_BYTES = 72; // BCrypt only looks at the first 72 bytes, the same rule as sign-up

    private final AppProperties props;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    public AdminBootstrap(AppProperties props, UserRepository users, PasswordEncoder encoder) {
        this.props = props;
        this.users = users;
        this.encoder = encoder;
    }

    /** At start-up: creates the admin from rv.admin.* when it is configured and no such account exists yet. */
    @Override
    public void run(ApplicationArguments args) {
        AppProperties.Admin admin = props.admin();
        if (!admin.isConfigured()) {
            return;
        }

        String email = admin.email().trim().toLowerCase(Locale.ROOT);
        String mobile = admin.mobile().trim();
        // Stop at start-up with a clear message, rather than creating a broken account.
        String password = admin.password();
        if (!Validators.isEmail(email) || !Validators.isMobile(mobile) || password.length() < PASSWORD_MIN
                || password.getBytes(StandardCharsets.UTF_8).length > PASSWORD_MAX_BYTES) {
            throw new IllegalStateException("RV_ADMIN_EMAIL must be a valid email, RV_ADMIN_MOBILE exactly 10 digits, "
                    + "and RV_ADMIN_PASSWORD 6 to 72 characters.");
        }

        if (users.findByEmail(email).isPresent() || users.findByMobile(mobile).isPresent()) {
            log.info("Admin bootstrap: an account with this email or mobile already exists, nothing to do.");
            return;
        }

        String name = Validators.truncate(Validators.clean(admin.name()), 60);
        users.insert(new User("a-" + UUID.randomUUID(), name.isEmpty() ? "Admin" : name, email, mobile, encoder.encode(password), Role.ADMIN, true));
        log.info("Admin bootstrap: created the admin account {}. Remove RV_ADMIN_PASSWORD from your settings now.", email);
    }
}
