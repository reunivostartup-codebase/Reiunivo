package com.reunivo.calling.serviceimpl;

import com.reunivo.calling.service.CallBridge;
import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.config.AppProperties;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Picks the CallBridge from rv.calling.provider: none (default), log, or exotel. */
@Configuration
public class CallingConfig {

    private static final Logger LOG = LoggerFactory.getLogger(CallingConfig.class);

    @Bean
    public CallBridge callBridge(AppProperties props) {
        AppProperties.Calling calling = props.calling();
        String provider = calling.provider().trim().toLowerCase(Locale.ROOT);
        switch (provider) {
            case "exotel" -> {
                if (calling.exotel().isConfigured()) {
                    return new ExotelCallBridge(calling.exotel(), calling.timeLimitSeconds());
                }
                LOG.warn("rv.calling.provider=exotel but RV_EXOTEL_* settings are incomplete: masked calling is switched off.");
                return off();
            }
            case "log" -> {
                LOG.warn("rv.calling.provider=log: calls are only logged, no phone rings. Use this for local runs only.");
                return new LogCallBridge();
            }
            default -> {
                return off();
            }
        }
    }

    /** Calling switched off. */
    static CallBridge off() {
        return new CallBridge() {
            @Override
            public boolean enabled() {
                return false;
            }

            @Override
            public void connect(String first, String second) {
                throw new ApiException(ErrorCode.CALLING_UNAVAILABLE);
            }
        };
    }
}
