package com.reunivo.location;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Repository;

/** Keeps locations in memory (lost on restart). Replaced by your database class under the "db" profile. */
@Repository
@Profile("!db")
public class InMemoryLocationRepository implements LocationRepository {

    private static final int MAX_KEPT = 10_000; // an in-memory list must not grow forever

    private final List<LocationRecord> locations = new CopyOnWriteArrayList<>();

    @Override
    public synchronized LocationRecord save(LocationRecord location) {
        locations.add(location);
        if (locations.size() > MAX_KEPT) {
            locations.remove(0);
        }
        return location;
    }

    @Override
    public List<LocationRecord> findAll() {
        return List.copyOf(locations);
    }
}
