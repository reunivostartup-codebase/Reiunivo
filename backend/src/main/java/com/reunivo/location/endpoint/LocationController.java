package com.reunivo.location.endpoint;

import com.reunivo.common.service.RateLimiter;
import com.reunivo.config.AppProperties;
import com.reunivo.location.dto.LocationRequest;
import com.reunivo.location.service.LocationService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Stores where finders roughly were (about 1 km), so owners can be told where their item turned up. */
@RestController
public class LocationController {

    private final LocationService locations;
    private final RateLimiter limiter;
    private final AppProperties props;

    public LocationController(LocationService locations, RateLimiter limiter, AppProperties props) {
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
        locations.record(body);
        return Map.of("ok", true);
    }
}
