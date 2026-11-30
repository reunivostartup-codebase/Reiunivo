package com.reunivo.user;

import java.util.Optional;

/**
 * Where users are stored. Today: InMemoryUserRepository. To use your database, write another class that
 * implements this interface (see backend/README.md, "Connect your database").
 * email is always stored lower-case; mobile is the 10 digits.
 */
public interface UserRepository {

    Optional<User> findById(String id);

    Optional<User> findByEmail(String email);

    Optional<User> findByMobile(String mobile);

    /** Inserts or replaces (by id) and returns the saved user. */
    User save(User user);
}
