package com.reunivo.admin.endpoint;

import com.reunivo.admin.dto.Change;
import com.reunivo.admin.dto.MemberResponse;
import com.reunivo.admin.dto.Team;
import com.reunivo.admin.service.TeamService;
import com.reunivo.auth.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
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

    private final TeamService team;
    private final AuthService auth;

    public TeamController(TeamService team, AuthService auth) {
        this.team = team;
        this.auth = auth;
    }

    /** GET /api/admin/team -> { members, untracked }: everyone, with how many QR codes each admin generated. */
    @GetMapping
    public Team list(HttpServletRequest request) {
        auth.requireSuperAdmin(request);
        return team.team();
    }

    /** POST /api/admin/team/{userId} { role?: "admin" | "user", canGenerate?: boolean } -> { member }. */
    @PostMapping("/{userId}")
    public MemberResponse change(@PathVariable String userId, @RequestBody Change body, HttpServletRequest request) {
        auth.requireSuperAdmin(request);
        return new MemberResponse(team.change(userId, body));
    }

    /** POST /api/admin/team/{userId}/delete -> { deleted: userId }. 404 unknown, 400 CANT_CHANGE_SUPER_ADMIN for the super admin. */
    @PostMapping("/{userId}/delete")
    public Map<String, String> delete(@PathVariable String userId, HttpServletRequest request) {
        auth.requireSuperAdmin(request);
        team.delete(userId);
        return Map.of("deleted", userId);
    }
}
