package com.reunivo.user.entity;

import com.reunivo.user.dto.UserView;
import java.util.Locale;

/**
 * A person with an account. The password is only ever kept as a BCrypt hash.
 * canGenerate: for admins, whether they may generate QR codes (the super admin decides).
 */
public record User(String id, String name, String email, String mobile, String passwordHash, Role role, boolean canGenerate) {

    /** What the API may show: everything except the password hash. isAdmin turns on the Admin view. The super admin may always generate. */
    public UserView view(boolean superAdmin) {
        return new UserView(id, name, email, mobile, role.name().toLowerCase(Locale.ROOT), role == Role.ADMIN, superAdmin,
                role == Role.ADMIN && (canGenerate || superAdmin));
    }

    /** Keeps the hash out of logs. */
    @Override
    public String toString() {
        return "User[" + id + "]";
    }
}
