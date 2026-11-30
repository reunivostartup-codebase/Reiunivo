package com.reunivo.user;

import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

/** Keeps users in memory (lost on restart). Replaced by your database class when the "db" profile is active. */
@Repository
@Profile("!db")
public class InMemoryUserRepository implements UserRepository {

    private final Map<String, User> byId = new ConcurrentHashMap<>();

    @Override
    public Optional<User> findById(String id) {
        return Optional.ofNullable(id == null ? null : byId.get(id));
    }

    @Override
    public Optional<User> findByEmail(String email) {
        return byId.values().stream().filter(u -> u.email().equalsIgnoreCase(email)).findFirst();
    }

    @Override
    public Optional<User> findByMobile(String mobile) {
        return byId.values().stream().filter(u -> u.mobile().equals(mobile)).findFirst();
    }

    @Override
    public User save(User user) {
        byId.put(user.id(), user);
        return user;
    }
}
