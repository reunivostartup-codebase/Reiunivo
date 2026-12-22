package com.reunivo.calling.serviceimpl;

import com.reunivo.calling.service.CallBridge;
import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.config.AppProperties;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Masked calls through Exotel's "connect two numbers" API:
 * POST https://{subdomain}/v1/Accounts/{sid}/Calls/connect.json  From=finder, To=owner, CallerId=ExoPhone.
 * Exotel rings the finder first; when they answer it rings the owner and joins them. Both see only the ExoPhone.
 * Calls are not recorded. Nothing about the numbers is stored by Reunivo.
 */
public class ExotelCallBridge implements CallBridge {

    private static final Logger LOG = LoggerFactory.getLogger(ExotelCallBridge.class);

    private final AppProperties.Exotel exotel;
    private final int timeLimitSeconds;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public ExotelCallBridge(AppProperties.Exotel exotel, int timeLimitSeconds) {
        this.exotel = exotel;
        this.timeLimitSeconds = timeLimitSeconds;
    }

    @Override
    public boolean enabled() {
        return true;
    }

    @Override
    public void connect(String first, String second) {
        Map<String, String> form = new LinkedHashMap<>();
        form.put("From", first);
        form.put("To", second);
        form.put("CallerId", exotel.callerId());
        form.put("CallType", "trans");
        form.put("Record", "false");
        if (timeLimitSeconds > 0) {
            form.put("TimeLimit", String.valueOf(timeLimitSeconds));
        }
        String body = form.entrySet().stream()
                .map(e -> enc(e.getKey()) + "=" + enc(e.getValue()))
                .collect(Collectors.joining("&"));
        String auth = Base64.getEncoder().encodeToString((exotel.apiKey() + ":" + exotel.apiToken()).getBytes(StandardCharsets.UTF_8));
        HttpRequest request = HttpRequest.newBuilder(URI.create("https://" + exotel.subdomain() + "/v1/Accounts/" + enc(exotel.sid()) + "/Calls/connect.json"))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Basic " + auth)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        try {
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 != 2) {
                // The body can echo the numbers, so only the status is logged.
                LOG.warn("Exotel refused a masked call: HTTP {}", response.statusCode());
                throw new ApiException(ErrorCode.CALL_FAILED);
            }
        } catch (IOException e) {
            LOG.warn("Exotel could not be reached: {}", e.getClass().getSimpleName());
            throw new ApiException(ErrorCode.CALL_FAILED);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(ErrorCode.CALL_FAILED);
        }
    }

    private static String enc(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}
