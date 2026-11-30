package com.reunivo.tag;

import java.util.List;
import java.util.Optional;

/**
 * Where tags are stored. Today: InMemoryTagRepository. To use your database, implement this interface
 * (see backend/README.md, "Connect your database"). Events live inside the Tag here; in SQL they are
 * normally their own table.
 */
public interface TagRepository {

    /** Every tag, newest code first. */
    List<Tag> findAll();

    List<Tag> findByOwnerId(String ownerId);

    Optional<Tag> findByCode(String code);

    /** Inserts or replaces (by code) and returns the saved tag. */
    Tag save(Tag tag);
}
