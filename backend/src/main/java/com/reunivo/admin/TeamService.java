package com.reunivo.admin;

import com.reunivo.auth.AuthService;
import com.reunivo.common.ApiException;
import com.reunivo.common.ErrorCode;
import com.reunivo.tag.TagRepository;
import com.reunivo.user.Role;
import com.reunivo.user.User;
import com.reunivo.user.UserRepository;
import com.reunivo.user.UserView;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The super admin's Team page: everyone with an account, who is an admin, who may generate QR codes,
 * and how many codes each admin has generated (per batch). Only the super admin may call this.
 */
@Service
public class TeamService {

    /** One batch an admin generated. codes: still in inventory (deleted ones are gone). inUse: linked to an item. */
    public record Batch(String batch, long codes, long inUse) {
    }

    /** One person on the Team page. generated / inUse are totals over their batches (0 for non-admins). */
    public record Member(String id, String name, String email, String mobile, String role, boolean superAdmin, boolean canGenerate,
                         long generated, long inUse, List<Batch> batches) {
    }

    /** untracked: codes generated before the server recorded who made them. */
    public record Team(List<Member> members, long untracked) {
    }

    /** Both optional: role "admin" | "user", canGenerate true | false. */
    public record Change(String role, Boolean canGenerate) {
    }

    private final UserRepository users;
    private final TagRepository tags;
    private final AuthService auth;

    public TeamService(UserRepository users, TagRepository tags, AuthService auth) {
        this.users = users;
        this.tags = tags;
        this.auth = auth;
    }

    /** Everyone with an account, admins first, with their batch counts. Three queries in total, whatever the team size. */
    public Team team() {
        Map<String, List<TagRepository.BatchCount>> byAdmin = tags.batchCounts().stream()
                .collect(Collectors.groupingBy(TagRepository.BatchCount::createdBy));
        List<Member> members = users.findAll().stream().map(u -> member(u, byAdmin.getOrDefault(u.id(), List.of()))).toList();
        return new Team(members, tags.untrackedCount());
    }

    /**
     * Make someone an admin or a user again, and/or switch their QR generation on or off. The super admin can't be changed.
     * One transaction, so a role change and an access change are saved together or not at all.
     */
    @Transactional
    public Member change(String userId, Change change) {
        User user = users.findById(userId).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
        if (auth.isSuperAdmin(user)) {
            throw new ApiException(ErrorCode.CANT_CHANGE_SUPER_ADMIN);
        }
        if (change == null || (change.role() == null && change.canGenerate() == null)) {
            throw new ApiException(ErrorCode.INVALID_REQUEST);
        }
        if (change.role() != null) {
            Role role = switch (change.role()) {
                case "admin" -> Role.ADMIN;
                case "user" -> Role.USER;
                default -> throw new ApiException(ErrorCode.INVALID_REQUEST);
            };
            users.setRole(userId, role);
        }
        if (change.canGenerate() != null) {
            users.setCanGenerate(userId, change.canGenerate());
        }
        User updated = users.findById(userId).orElseThrow();
        return member(updated, tags.batchCountsBy(userId));
    }

    /** Same fields as the user's own UserView (role, superAdmin, canGenerate), plus their batches. */
    private Member member(User u, List<TagRepository.BatchCount> batches) {
        UserView v = auth.view(u);
        List<Batch> list = batches.stream().map(b -> new Batch(b.batch(), b.codes(), b.inUse())).toList();
        return new Member(v.id(), v.name(), v.email(), v.mobile(), v.role(), v.superAdmin(), v.canGenerate(),
                list.stream().mapToLong(Batch::codes).sum(), list.stream().mapToLong(Batch::inUse).sum(), list);
    }
}
