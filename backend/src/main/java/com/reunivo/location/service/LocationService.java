package com.reunivo.location.service;

import com.reunivo.location.dto.LocationRequest;

/** Stores where finders roughly were (about 1 km), so owners can be told where their item turned up. */
public interface LocationService {

    /**
     * Checks the position and stores it rounded to 2 decimals (about 1 km), so an exact position is never stored.
     * 400 INVALID_LOCATION when the position or the tag code is not valid.
     */
    void record(LocationRequest body);
}
