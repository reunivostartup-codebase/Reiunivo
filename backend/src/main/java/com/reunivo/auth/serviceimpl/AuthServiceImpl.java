package com.reunivo.auth.serviceimpl;

import com.reunivo.auth.service.AuthService;
import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.common.service.RateLimiter;
import com.reunivo.common.util.Validators;
import com.reunivo.config.AppProperties;
import com.reunivo.user.dto.UserView;
import com.reunivo.user.entity.Role;
import com.reunivo.user.entity.User;
import com.reunivo.user.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/**
 * AuthService: accounts and sessions. After login the server keeps the user id in the HTTP session and the browser holds
 * only an opaque, HttpOnly session cookie. Nothing the browser sends (such as an x-user-id header) is trusted as identity.
 */
@Service
public class AuthServiceImpl implements AuthService {

    private static final String SESSION_KEY = "RV_USER_ID";
    private static final int NAME_MAX = 60;
    private static final int PASSWORD_MIN = 6;
    private static final int PASSWORD_MAX_BYTES = 72; // BCrypt only looks at the first 72 bytes
    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(15);

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final RateLimiter limiter;
    private final AppProperties props;
    /** A real BCrypt hash nobody can match. Checked when the account doesn't exist, so both failures take equally long. */
    private final String dummyHash;

    public AuthServiceImpl(UserRepository users, PasswordEncoder encoder, RateLimiter limiter, AppProperties props) {
        this.users = users;
        this.encoder = encoder;
        this.limiter = limiter;
        this.props = props;
        this.dummyHash = encoder.encode(UUID.randomUUID().toString());
    }

    // ---- who is calling -------------------------------------------------------------------------------------

    /** The logged-in user, read from the server-side session only. Empty for visitors. */
    @Override
    public Optional<User> current(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null) {
            return Optional.empty();
        }
        String userId = (String) session.getAttribute(SESSION_KEY);
        return userId == null ? Optional.empty() : users.findById(userId);
    }

    /** The logged-in user, or 401. */
    @Override
    public User require(HttpServletRequest request) {
        return current(request).orElseThrow(() -> new ApiException(ErrorCode.UNAUTHORIZED));
    }

    /** The logged-in admin, or 401 / 403. */
    @Override
    public User requireAdmin(HttpServletRequest request) {
        User user = require(request);
        if (user.role() != Role.ADMIN) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        return user;
    }

    /**
     * The super admin: the admin whose email is rv.super-admin-email (or the first admin's).
     * When neither email is set there is no super admin at all, so a blank setting never matches anyone.
     */
    @Override
    public boolean isSuperAdmin(User user) {
        String superAdmin = props.superAdmin();
        return user.role() == Role.ADMIN && !superAdmin.isEmpty() && superAdmin.equals(user.email());
    }

    /** The logged-in super admin, or 401 / 403. */
    @Override
    public User requireSuperAdmin(HttpServletRequest request) {
        User user = require(request);
        if (!isSuperAdmin(user)) {
            throw new ApiException(ErrorCode.FORBIDDEN);
        }
        return user;
    }

    /** The logged-in admin who may generate QR codes, or 401 / 403 / GENERATE_NOT_ALLOWED. */
    @Override
    public User requireGenerator(HttpServletRequest request) {
        User admin = requireAdmin(request);
        if (!admin.canGenerate() && !isSuperAdmin(admin)) {
            throw new ApiException(ErrorCode.GENERATE_NOT_ALLOWED);
        }
        return admin;
    }

    /** What the browser gets for this user, including whether they are the super admin. */
    @Override
    public UserView view(User user) {
        return user.view(isSuperAdmin(user));
    }

    /** Starts a fresh session for this user (a new session id every login, which prevents session fixation). */
    @Override
    public void signIn(HttpServletRequest request, User user) {
        if (request.getSession(false) != null) {
            request.changeSessionId();
        }
        request.getSession(true).setAttribute(SESSION_KEY, user.id());
    }

    /** Ends the session on the server. Does nothing when there is no session. */
    @Override
    public void signOut(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }

    // ---- login ---------------------------------------------------------------------------------------------

    /** Log in with an email OR a mobile number, plus the password. Returns the account or throws an ApiException. */
    @Override
    public User login(String email, String mobile, String password) {
        Optional<User> found;
        String key;
        if (email != null) {
            if (!Validators.isEmail(email)) {
                throw new ApiException(ErrorCode.INVALID_USERNAME);
            }
            key = email.trim().toLowerCase(Locale.ROOT);
            limit(key);
            found = users.findByEmail(key);
        } else if (mobile != null) {
            if (!Validators.isMobile(mobile)) {
                throw new ApiException(ErrorCode.INVALID_USERNAME);
            }
            key = mobile.trim();
            limit(key);
            found = users.findByMobile(key);
        } else {
            throw new ApiException(ErrorCode.INVALID_USERNAME);
        }

        if (password == null || password.isEmpty()) {
            throw new ApiException(ErrorCode.INVALID_PASSWORD); // nothing was typed: a form mistake, says nothing about accounts
        }
        // From here on there is ONE answer for "no such account" and "wrong password": INVALID_CREDENTIALS.
        // The hash is checked either way (against a dummy when the account is missing) so timing doesn't give it away.
        boolean tooLong = tooLong(password);
        String hash = found.map(User::passwordHash).orElse(dummyHash);
        boolean matches = !tooLong && encoder.matches(password, hash);
        if (found.isEmpty() || !matches) {
            throw new ApiException(ErrorCode.INVALID_CREDENTIALS);
        }
        return found.get();
    }

    /** Brute-force protection: only so many attempts per account per 15 minutes. */
    private void limit(String key) {
        limiter.check("login:" + key, props.rateLimit().loginAttempts(), LOGIN_WINDOW);
    }

    // ---- sign up -------------------------------------------------------------------------------------------

    /** Creates a normal (non-admin) account. Both an email and a mobile number are required and must be unique. */
    @Override
    public User signup(String name, String email, String mobile, String password) {
        String cleanName = checkedName(name);
        String cleanEmail = checkedEmail(email);
        String cleanMobile = checkedMobile(mobile);
        checkNewPassword(password);
        if (users.findByEmail(cleanEmail).isPresent()) {
            throw new ApiException(ErrorCode.EMAIL_EXISTS);
        }
        if (users.findByMobile(cleanMobile).isPresent()) {
            throw new ApiException(ErrorCode.MOBILE_EXISTS);
        }
        User user = new User("u-" + UUID.randomUUID(), cleanName, cleanEmail, cleanMobile, encoder.encode(password), Role.USER, true);
        try {
            users.insert(user);
        } catch (DuplicateKeyException e) {
            // Two people signed up with the same email or mobile at the very same moment: the database stopped the second one.
            throw new ApiException(users.findByEmail(cleanEmail).isPresent() ? ErrorCode.EMAIL_EXISTS : ErrorCode.MOBILE_EXISTS);
        }
        return user;
    }

    // ---- profile ---------------------------------------------------------------------------------------------

    /**
     * The person changes their own name, email and mobile, with the same rules as sign-up. The email and mobile must not
     * belong to anyone else. The super admin can't change their email: it is what makes them the super admin.
     */
    @Override
    public User updateProfile(User user, String name, String email, String mobile) {
        String cleanName = checkedName(name);
        String cleanEmail = checkedEmail(email);
        String cleanMobile = checkedMobile(mobile);
        if (isSuperAdmin(user) && !cleanEmail.equals(user.email())) {
            throw new ApiException(ErrorCode.CANT_CHANGE_SUPER_ADMIN);
        }
        if (users.findByEmail(cleanEmail).filter(other -> !other.id().equals(user.id())).isPresent()) {
            throw new ApiException(ErrorCode.EMAIL_EXISTS);
        }
        if (users.findByMobile(cleanMobile).filter(other -> !other.id().equals(user.id())).isPresent()) {
            throw new ApiException(ErrorCode.MOBILE_EXISTS);
        }
        try {
            users.updateProfile(user.id(), cleanName, cleanEmail, cleanMobile);
        } catch (DuplicateKeyException e) {
            // Someone else took the email or mobile at the very same moment.
            boolean emailTaken = users.findByEmail(cleanEmail).filter(other -> !other.id().equals(user.id())).isPresent();
            throw new ApiException(emailTaken ? ErrorCode.EMAIL_EXISTS : ErrorCode.MOBILE_EXISTS);
        }
        return users.findById(user.id()).orElseThrow(() -> new ApiException(ErrorCode.UNAUTHORIZED));
    }

    /** Changes the password after checking the current one (WRONG_PASSWORD). Limited like logins, against guessing. */
    @Override
    public void changePassword(User user, String currentPassword, String newPassword) {
        limiter.check("password:" + user.id(), props.rateLimit().loginAttempts(), LOGIN_WINDOW);
        if (currentPassword == null || tooLong(currentPassword) || !encoder.matches(currentPassword, user.passwordHash())) {
            throw new ApiException(ErrorCode.WRONG_PASSWORD);
        }
        checkNewPassword(newPassword);
        users.setPasswordHash(user.id(), encoder.encode(newPassword));
    }

    // ---- the rules shared by sign-up and the profile ----------------------------------------------------------

    private static String checkedName(String name) {
        String clean = Validators.clean(name);
        if (clean.isEmpty() || clean.length() > NAME_MAX) {
            throw new ApiException(ErrorCode.INVALID_NAME);
        }
        return clean;
    }

    private static String checkedEmail(String email) {
        if (!Validators.isEmail(email)) {
            throw new ApiException(ErrorCode.INVALID_EMAIL);
        }
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static String checkedMobile(String mobile) {
        if (!Validators.isMobile(mobile)) {
            throw new ApiException(ErrorCode.INVALID_MOBILE);
        }
        return mobile.trim();
    }

    private static void checkNewPassword(String password) {
        if (password == null || password.length() < PASSWORD_MIN) {
            throw new ApiException(ErrorCode.WEAK_PASSWORD);
        }
        if (tooLong(password)) {
            throw new ApiException(ErrorCode.PASSWORD_TOO_LONG);
        }
    }

    private static boolean tooLong(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length > PASSWORD_MAX_BYTES;
    }
}
