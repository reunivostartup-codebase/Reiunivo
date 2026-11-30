package com.reunivo.auth;

import com.reunivo.user.User;
import com.reunivo.user.UserView;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuthController {

    /** Send either email or mobile, plus password. */
    public record LoginRequest(String email, String mobile, String password) {
    }

    public record SignupRequest(String name, String email, String mobile, String password) {
    }

    public record UserResponse(UserView user) {
    }

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    /** POST /api/login -> { user } and a session cookie. */
    @PostMapping("/api/login")
    public UserResponse login(@RequestBody LoginRequest body, HttpServletRequest request) {
        User user = auth.login(body.email(), body.mobile(), body.password());
        auth.signIn(request, user);
        return new UserResponse(user.view());
    }

    /** POST /api/signup -> 201 { user }. The new user is logged in straight away. */
    @PostMapping("/api/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse signup(@RequestBody SignupRequest body, HttpServletRequest request) {
        User user = auth.signup(body.name(), body.email(), body.mobile(), body.password());
        auth.signIn(request, user);
        return new UserResponse(user.view());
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
        return new UserResponse(auth.require(request).view());
    }

    /** GET /api/health for load balancers and uptime checks. */
    @GetMapping("/api/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }
}
