package com.reunivo.user;

import java.util.Locale;

/** A person with an account. The password is only ever kept as a BCrypt hash. */
public record User(String id, String name, String email, String mobile, String passwordHash, Role role) {

    /** What the API may show: everything except the password hash. */
    public UserView view() {
        return new UserView(id, name, email, mobile, role.name().toLowerCase(Locale.ROOT));
    }

    /** Keeps the hash out of logs. */
    @Override
    public String toString() {
        return "User[" + id + "]";
    }
}
