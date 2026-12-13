package com.reunivo.auth.service;

import com.reunivo.user.dto.UserView;
import com.reunivo.user.entity.User;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;

/**
 * Accounts and sessions. After login the server keeps the user id in the HTTP session and the browser holds only
 * an opaque, HttpOnly session cookie. Nothing the browser sends (such as an x-user-id header) is trusted as identity.
 */
public interface AuthService {

    // ---- who is calling -------------------------------------------------------------------------------------

    /** The logged-in user, read from the server-side session only. Empty for visitors. */
    Optional<User> current(HttpServletRequest request);

    /** The logged-in user, or 401. */
    User require(HttpServletRequest request);

    /** The logged-in admin, or 401 / 403. */
    User requireAdmin(HttpServletRequest request);

    /**
     * The super admin: the admin whose email is rv.super-admin-email (or the first admin's).
     * When neither email is set there is no super admin at all, so a blank setting never matches anyone.
     */
    boolean isSuperAdmin(User user);

    /** The logged-in super admin, or 401 / 403. */
    User requireSuperAdmin(HttpServletRequest request);

    /** The logged-in admin who may generate QR codes, or 401 / 403 / GENERATE_NOT_ALLOWED. */
    User requireGenerator(HttpServletRequest request);

    /** What the browser gets for this user, including whether they are the super admin. */
    UserView view(User user);

    /** Starts a fresh session for this user (a new session id every login, which prevents session fixation). */
    void signIn(HttpServletRequest request, User user);

    /** Ends the session on the server. Does nothing when there is no session. */
    void signOut(HttpServletRequest request);

    // ---- login and sign up ----------------------------------------------------------------------------------

    /** Log in with an email OR a mobile number, plus the password. Returns the account or throws an ApiException. */
    User login(String email, String mobile, String password);

    /** Creates a normal (non-admin) account. Both an email and a mobile number are required and must be unique. */
    User signup(String name, String email, String mobile, String password);

    // ---- profile ---------------------------------------------------------------------------------------------

    /** The person changes their own name, email and mobile (same rules as sign-up). Returns the updated account. */
    User updateProfile(User user, String name, String email, String mobile);

    /** Changes the person's password after checking the current one. */
    void changePassword(User user, String currentPassword, String newPassword);
}
