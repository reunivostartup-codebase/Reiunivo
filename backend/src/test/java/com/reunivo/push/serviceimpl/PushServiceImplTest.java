package com.reunivo.push.serviceimpl;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.reunivo.config.AppProperties;
import com.reunivo.push.repository.PushRepository;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class PushServiceImplTest {

    private static PushServiceImpl service() {
        AppProperties props = new AppProperties(false, "", List.of(), new AppProperties.RateLimits(10, 30, 60),
                new AppProperties.Admin("Admin", "", "", ""), "", new AppProperties.Push("", "", "mailto:test@example.com"));
        return new PushServiceImpl(new PushRepository(null), props, new ObjectMapper());
    }

    @Test
    void aTagSendsAtMostOneScanAlertPerMinuteAndScansInThePauseDontExtendIt() {
        PushServiceImpl push = service();
        Instant t0 = Instant.parse("2026-01-01T10:00:00Z");

        assertTrue(push.scanAlertDue("RV-000000001", t0));
        assertFalse(push.scanAlertDue("RV-000000001", t0.plusSeconds(30)));
        assertTrue(push.scanAlertDue("RV-000000002", t0.plusSeconds(30))); // other tags are not affected
        assertTrue(push.scanAlertDue("RV-000000001", t0.plusSeconds(61))); // a minute after the first alert, not after the last scan
    }

    @Test
    void oldScanAlertsAreForgottenSoMemoryStaysBounded() {
        PushServiceImpl push = service();
        Instant t0 = Instant.parse("2026-01-01T10:00:00Z");
        for (int i = 0; i < 5000; i++) { // a different tag every second, for well over an hour
            push.scanAlertDue(String.format("RV-%09d", i), t0.plusSeconds(i));
            assertTrue(push.rememberedScanAlerts() <= 1000); // before the fix this grew to 5000
        }
    }
}
