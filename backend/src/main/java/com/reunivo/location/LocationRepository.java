package com.reunivo.location;

import java.util.List;

/** Where finder locations are stored. Today: InMemoryLocationRepository. Implement this for your database. */
public interface LocationRepository {

    LocationRecord save(LocationRecord location);

    /** Everything stored, oldest first. */
    List<LocationRecord> findAll();
}
