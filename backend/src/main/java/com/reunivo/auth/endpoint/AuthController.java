package com.reunivo.auth.endpoint;

import com.reunivo.auth.dto.LoginRequest;
import com.reunivo.auth.dto.PasswordRequest;
import com.reunivo.auth.dto.ProfileRequest;
import com.reunivo.auth.dto.SignupRequest;
import com.reunivo.auth.dto.UserResponse;
import com.reunivo.auth.service.AuthService;
import com.reunivo.user.entity.User;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Log in, sign up, log out, "who am I", and the health check. */
@RestController
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    /** POST /api/login -> { user } and a session cookie. */
    @PostMapping("/api/login")
    public UserResponse login(@RequestBody LoginRequest body, HttpServletRequest request) {
        User user = auth.login(body.email(), body.mobile(), body.password());
        auth.signIn(request, user);
        return new UserResponse(auth.view(user));
    }

    /** POST /api/signup -> 201 { user }. The new user is logged in straight away. */
    @PostMapping("/api/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse signup(@RequestBody SignupRequest body, HttpServletRequest request) {
        User user = auth.signup(body.name(), body.email(), body.mobile(), body.password());
        auth.signIn(request, user);
        return new UserResponse(auth.view(user));
    }

    /** POST /api/logout ends the session on the server. Safe to call when already logged out. */
    @PostMapping("/api/logout")
    public Map<String, String> logout(HttpServletRequest request) {
        auth.signOut(request);
        return Map.of("message", "Logged out");
    }

    /** GET /api/me -> { user }, or 401 when the session is missing or expired. */
    @GetMapping("/api/me")
    public UserResponse me(HttpServletRequest request) {
        return new UserResponse(auth.view(auth.require(request)));
    }

    /** POST /api/me { name, email, mobile } -> { user }: the logged-in person edits their own profile. */
    @PostMapping("/api/me")
    public UserResponse updateProfile(@RequestBody ProfileRequest body, HttpServletRequest request) {
        User user = auth.require(request);
        return new UserResponse(auth.view(auth.updateProfile(user, body.name(), body.email(), body.mobile())));
    }

    /** POST /api/me/password { currentPassword, newPassword } -> { ok: true }. 400 WRONG_PASSWORD when the current one is wrong. */
    @PostMapping("/api/me/password")
    public Map<String, Boolean> changePassword(@RequestBody PasswordRequest body, HttpServletRequest request) {
        auth.changePassword(auth.require(request), body.currentPassword(), body.newPassword());
        return Map.of("ok", true);
    }

    /** GET /api/health for load balancers and uptime checks. */
    @GetMapping("/api/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }
}
