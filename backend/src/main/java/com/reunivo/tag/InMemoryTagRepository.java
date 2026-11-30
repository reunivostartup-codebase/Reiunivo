package com.reunivo.tag;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

/** Keeps tags in memory (lost on restart). Replaced by your database class when the "db" profile is active. */
@Repository
@Profile("!db")
public class InMemoryTagRepository implements TagRepository {

    private final Map<String, Tag> byCode = new ConcurrentHashMap<>();

    @Override
    public List<Tag> findAll() {
        return byCode.values().stream().sorted(Comparator.comparing(Tag::code).reversed()).toList();
    }

    @Override
    public List<Tag> findByOwnerId(String ownerId) {
        return findAll().stream().filter(t -> ownerId.equals(t.ownerId())).toList();
    }

    @Override
    public Optional<Tag> findByCode(String code) {
        return Optional.ofNullable(code == null ? null : byCode.get(code));
    }

    @Override
    public Tag save(Tag tag) {
        byCode.put(tag.code(), tag);
        return tag;
    }
}
