package com.reunivo.location.serviceimpl;

import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.common.util.Validators;
import com.reunivo.location.dto.LocationRequest;
import com.reunivo.location.entity.LocationRecord;
import com.reunivo.location.repository.LocationRepository;
import com.reunivo.location.service.LocationService;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** LocationService: validates a finder's position, rounds it and saves it. */
@Service
public class LocationServiceImpl implements LocationService {

    private final LocationRepository locations;

    public LocationServiceImpl(LocationRepository locations) {
        this.locations = locations;
    }

    @Override
    public void record(LocationRequest body) {
        if (!isValid(body)) {
            throw new ApiException(ErrorCode.INVALID_LOCATION);
        }
        locations.insert(new LocationRecord(UUID.randomUUID().toString(), body.code(), round(body.lat()), round(body.lng()), Instant.now()));
    }

    /** Latitude is -90 to 90, longitude is -180 to 180, and a tag code (if given) must look like RV-000000001. */
    private static boolean isValid(LocationRequest body) {
        Double lat = body.lat();
        Double lng = body.lng();
        if (lat == null || lng == null || lat.isNaN() || lng.isNaN()) {
            return false;
        }
        boolean codeOk = body.code() == null || Validators.isTagCode(body.code());
        return codeOk && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    }

    private static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
