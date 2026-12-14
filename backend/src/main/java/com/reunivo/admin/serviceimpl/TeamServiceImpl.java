package com.reunivo.admin.serviceimpl;

import com.reunivo.admin.dto.Batch;
import com.reunivo.admin.dto.Change;
import com.reunivo.admin.dto.Member;
import com.reunivo.admin.dto.Team;
import com.reunivo.admin.service.TeamService;
import com.reunivo.auth.service.AuthService;
import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.tag.dto.BatchCount;
import com.reunivo.tag.repository.TagRepository;
import com.reunivo.user.dto.UserView;
import com.reunivo.user.entity.Role;
import com.reunivo.user.entity.User;
import com.reunivo.user.repository.UserRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** TeamService: reads users and their batch counts, and changes roles and QR access. */
@Service
public class TeamServiceImpl implements TeamService {

    private final UserRepository users;
    private final TagRepository tags;
    private final AuthService auth;

    public TeamServiceImpl(UserRepository users, TagRepository tags, AuthService auth) {
        this.users = users;
        this.tags = tags;
        this.auth = auth;
    }

    /** Everyone with an account, admins first, with their batch counts. Three queries in total, whatever the team size. */
    @Override
    public Team team() {
        Map<String, List<BatchCount>> byAdmin = tags.batchCounts().stream()
                .collect(Collectors.groupingBy(BatchCount::createdBy));
        List<Member> members = users.findAll().stream().map(u -> member(u, byAdmin.getOrDefault(u.id(), List.of()))).toList();
        return new Team(members, tags.untrackedCount());
    }

    /**
     * Make someone an admin or a user again, and/or switch their QR generation on or off. The super admin can't be changed.
     * One transaction, so a role change and an access change are saved together or not at all.
     */
    @Override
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

    @Override
    @Transactional
    public void delete(String userId) {
        User user = users.findById(userId).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND));
        if (auth.isSuperAdmin(user)) {
            throw new ApiException(ErrorCode.CANT_CHANGE_SUPER_ADMIN);
        }
        tags.releaseOwnedBy(userId);
        tags.forgetCreator(userId);
        users.delete(userId); // push subscriptions are removed with it (ON DELETE CASCADE)
    }

    /** Same fields as the user's own UserView (role, superAdmin, canGenerate), plus their batches. */
    private Member member(User u, List<BatchCount> batches) {
        UserView v = auth.view(u);
        List<Batch> list = batches.stream().map(b -> new Batch(b.batch(), b.codes(), b.inUse())).toList();
        return new Member(v.id(), v.name(), v.email(), v.mobile(), v.role(), v.isAdmin(), v.superAdmin(), v.canGenerate(),
                list.stream().mapToLong(Batch::codes).sum(), list.stream().mapToLong(Batch::inUse).sum(), list);
    }
}
