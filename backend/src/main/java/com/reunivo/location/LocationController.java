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
     * POST /api/sendlocation { code | null, lat, lng } -> 201 { ok: true }.
     * Public: sent by the finder's browser as soon as a finder page opens (and only if the finder allowed location).
     * The server rounds to 2 decimals (about 1 km) itself, so an exact position is never kept even if one is sent.
     */
    @PostMapping("/api/sendlocation")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Boolean> send(@RequestBody LocationRequest body, HttpServletRequest request) {
        limiter.check("public:" + request.getRemoteAddr(), props.rateLimit().publicRequests(), Duration.ofMinutes(1));

        Double lat = body.lat();
        Double lng = body.lng();
        boolean valid = lat != null && lng != null && !lat.isNaN() && !lng.isNaN() && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
        if (!valid || (body.code() != null && !Validators.isTagCode(body.code()))) {
            throw new ApiException(ErrorCode.INVALID_LOCATION);
        }
        locations.save(new LocationRecord(UUID.randomUUID().toString(), body.code(), round(lat), round(lng), Instant.now().toString()));
        return Map.of("ok", true);
    }

    private static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
