package com.reunivo.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import com.reunivo.common.service.RateLimiter;
import com.reunivo.common.serviceimpl.RateLimiterImpl;
import com.reunivo.common.util.Validators;
import java.time.Duration;
import org.junit.jupiter.api.Test;

/** Plain unit tests (no Spring) for the validation rules and the rate limiter. */
class CommonTest {

    @Test
    void emailNeedsADotInTheDomain() {
        for (String ok : new String[] {"priya@demo.com", "a.b+c@mail.co.in", " x@y.io "}) {
            assertTrue(Validators.isEmail(ok), ok);
        }
        for (String bad : new String[] {"", "wedfewdf", "a@b", "a@b.", "@demo.com", "a b@demo.com", "a@@demo.com", "a@demo.c"}) {
            assertFalse(Validators.isEmail(bad), bad);
        }
        assertFalse(Validators.isEmail(null));
    }

    @Test
    void mobileIsExactlyTenDigits() {
        assertTrue(Validators.isMobile("9876543210"));
        assertTrue(Validators.isMobile("0123456789"));
        for (String bad : new String[] {"", "12345", "98765432101", "+919876543210", "98765 43210", "98765-43210", "abcdefghij"}) {
            assertFalse(Validators.isMobile(bad), bad);
        }
        assertFalse(Validators.isMobile(null));
    }

    @Test
    void tagCodeIsRvAndNineDigits() {
        assertTrue(Validators.isTagCode("RV-000000001"));
        for (String bad : new String[] {"RV-12", "rv-000000001", "RV-0000000001", "RV-ABCDEFGHI", "000000001", "RV-7K2M9Q"}) {
            assertFalse(Validators.isTagCode(bad), bad);
        }
        assertFalse(Validators.isTagCode(null));
    }

    @Test
    void finderIdIsASafeToken() {
        assertTrue(Validators.isFinderId("ce78db45-9e11-400d-b280-c813b9f8f276"));
        assertTrue(Validators.isFinderId("anon-session-id"));
        for (String bad : new String[] {"short", "has space in it", "bad!chars-here", "x".repeat(65)}) {
            assertFalse(Validators.isFinderId(bad), bad);
        }
        assertFalse(Validators.isFinderId(null));
    }

    @Test
    void cleanRemovesControlCharactersAndTrims() {
        assertEquals("ok   text", Validators.clean("ok\u0000\u0007 text"));
        assertEquals("a b", Validators.clean("  a\nb  "));
        assertEquals("", Validators.clean(null));
        assertEquals("abc", Validators.truncate("abcdef", 3));
        assertEquals("ab", Validators.truncate("ab", 3));
    }

    @Test
    void rateLimiterBlocksOnlyTheKeyThatIsOverTheLimit() {
        RateLimiter limiter = new RateLimiterImpl();
        Duration minute = Duration.ofMinutes(1);
        for (int i = 0; i < 3; i++) {
            limiter.check("a", 3, minute);
        }
        ApiException blocked = assertThrows(ApiException.class, () -> limiter.check("a", 3, minute));
        assertEquals(ErrorCode.TOO_MANY_REQUESTS, blocked.code());
        assertEquals(429, blocked.status().value());
        limiter.check("b", 3, minute); // another key is unaffected
        limiter.reset();
        limiter.check("a", 3, minute); // and a reset starts again
    }

    @Test
    void rateLimiterWindowsExpire() throws InterruptedException {
        RateLimiter limiter = new RateLimiterImpl();
        limiter.check("a", 1, Duration.ofMillis(250));
        assertThrows(ApiException.class, () -> limiter.check("a", 1, Duration.ofMillis(250)));
        Thread.sleep(400);
        limiter.check("a", 1, Duration.ofMillis(250));
    }

    @Test
    void everyErrorCodeHasAStatusAndTheExceptionCarriesIt() {
        for (ErrorCode code : ErrorCode.values()) {
            assertTrue(code.status().value() >= 400, code.name());
        }
        assertEquals(409, new ApiException(ErrorCode.TAG_ALREADY_LINKED).status().value());
    }
}
