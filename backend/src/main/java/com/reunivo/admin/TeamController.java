package com.reunivo.admin;

import com.reunivo.auth.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Super admin only. Every call answers 401 without a login and 403 for anyone but the super admin. */
@RestController
@RequestMapping("/api/admin/team")
public class TeamController {

    /** { member }: one person after a change. */
    public record MemberResponse(TeamService.Member member) {
    }

    private final TeamService team;
    private final AuthService auth;

    public TeamController(TeamService team, AuthService auth) {
        this.team = team;
        this.auth = auth;
    }

    /** GET /api/admin/team -> { members, untracked }: everyone, with how many QR codes each admin generated. */
    @GetMapping
    public TeamService.Team list(HttpServletRequest request) {
        auth.requireSuperAdmin(request);
        return team.team();
    }

    /** POST /api/admin/team/{userId} { role?: "admin" | "user", canGenerate?: boolean } -> { member }. */
    @PostMapping("/{userId}")
    public MemberResponse change(@PathVariable String userId, @RequestBody TeamService.Change body, HttpServletRequest request) {
        auth.requireSuperAdmin(request);
        return new MemberResponse(team.change(userId, body));
    }
}
