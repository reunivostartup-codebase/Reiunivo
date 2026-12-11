package com.reunivo.location;

import com.reunivo.common.ApiException;
import com.reunivo.common.ErrorCode;
import com.reunivo.common.RateLimiter;
import com.reunivo.common.Validators;
import com.reunivo.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Stores where finders roughly were (about 1 km), so owners can be told where their item turned up. */
@RestController
public class LocationController {

    /** code is the tag being viewed, or null on the lookup page. */
    public record LocationRequest(String code, Double lat, Double lng) {
    }

    private final LocationRepository locations;
    private final RateLimiter limiter;
    private final AppProperties props;

    public LocationController(LocationRepository locations, RateLimiter limiter, AppProperties props) {
        this.locations = locations;
        this.limiter = limiter;
        this.props = props;
    }

    /**
     * POST /api/sendlocation { code | null, lat, lng } gives 201 { ok: true }.
     * Public: the finder's browser sends it as soon as a finder page opens, and only if the finder allowed location.
     * The server rounds to 2 decimals (about 1 km) itself, so an exact position is never stored.
     */
    @PostMapping("/api/sendlocation")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Boolean> send(@RequestBody LocationRequest body, HttpServletRequest request) {
        limiter.check("public:" + request.getRemoteAddr(), props.rateLimit().publicRequests(), Duration.ofMinutes(1));

        if (!isValid(body)) {
            throw new ApiException(ErrorCode.INVALID_LOCATION);
        }
        locations.insert(new LocationRecord(UUID.randomUUID().toString(), body.code(), round(body.lat()), round(body.lng()), Instant.now()));
        return Map.of("ok", true);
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
