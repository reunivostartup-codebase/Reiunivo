package com.reunivo;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.reunivo.location.LocationRecord;
import com.reunivo.location.LocationRepository;
import jakarta.servlet.http.Cookie;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Exercises every endpoint through the real controllers, using the seeded demo data.
 * State is shared inside one run, so each test makes its own users, tags and finder ids.
 */
@SpringBootTest(properties = "rv.rate-limit.login-attempts=40")
@ActiveProfiles("local") // in-memory H2 database with the demo data (see application-local.yml)
@AutoConfigureMockMvc
class ApiFlowTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @Autowired
    LocationRepository locations;

    private static final AtomicLong COUNTER = new AtomicLong(8_000_000_000L);
    private static MockHttpSession adminSession;
    /** Logins live in the database (Spring Session), so a test "session" stands for the login cookie the server set. */
    private static final Map<MockHttpSession, Cookie> LOGIN_COOKIES = Collections.synchronizedMap(new IdentityHashMap<>());

    private static MockHttpSession loggedIn(MvcResult result) {
        Cookie cookie = result.getResponse().getCookie("RVSESSION");
        assertNotNull(cookie, "the server should set the RVSESSION login cookie");
        MockHttpSession handle = new MockHttpSession();
        LOGIN_COOKIES.put(handle, cookie);
        return handle;
    }

    private static Cookie cookieOf(MockHttpSession session) {
        return LOGIN_COOKIES.get(session);
    }

    // ---- helpers -------------------------------------------------------------------------------------------

    private ResultActions postJson(String url, Object body, MockHttpSession session) throws Exception {
        MockHttpServletRequestBuilder request = post(url).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        if (session != null) {
            request.cookie(cookieOf(session));
        }
        return mvc.perform(request);
    }

    private ResultActions getJson(String url, MockHttpSession session) throws Exception {
        MockHttpServletRequestBuilder request = get(url);
        if (session != null) {
            request.cookie(cookieOf(session));
        }
        return mvc.perform(request);
    }

    private JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    private MockHttpSession login(String email, String password) throws Exception {
        MvcResult result = postJson("/api/login", Map.of("email", email, "password", password), null).andExpect(status().isOk()).andReturn();
        return loggedIn(result);
    }

    private synchronized MockHttpSession admin() throws Exception {
        if (adminSession == null) {
            adminSession = login("admin@reunivo.app", "admin123");
        }
        return adminSession;
    }

    private record Account(MockHttpSession session, String id, String email, String mobile) {
    }

    /** A brand-new user (signed up and logged in), so tests never interfere with each other. */
    private Account newUser() throws Exception {
        long n = COUNTER.incrementAndGet();
        String email = "user" + n + "@example.com";
        String mobile = String.valueOf(n);
        MvcResult result = postJson("/api/signup", Map.of("name", "Test User", "email", email, "mobile", mobile, "password", "secret1"), null)
                .andExpect(status().isCreated())
                .andReturn();
        String id = json.readTree(result.getResponse().getContentAsString()).at("/user/id").asText();
        return new Account(loggedIn(result), id, email, mobile);
    }

    private static Map<String, Object> batch(String size, int qty) {
        return Map.of("lines", List.of(Map.of("size", size, "qty", qty)));
    }

    /** The admin generates one tag and activates it, so a user can claim it. Its code is returned. */
    private String newUnassignedTag() throws Exception {
        JsonNode created = body(postJson("/api/tags/generate", batch("sticker-square-2", 1), admin()).andExpect(status().isCreated()));
        String code = created.at("/tags/0/code").asText();
        postJson("/api/tags/ready", Map.of("codes", List.of(code)), admin()).andExpect(status().isOk());
        return code;
    }

    /** A tag that is active and owned by this user. */
    private String activeTagFor(Account owner) throws Exception {
        String code = newUnassignedTag();
        postJson("/api/tags/activate", Map.of("code", code, "item", Map.of("name", "Test item", "category", "Backpacks", "note", "hello")), owner.session())
                .andExpect(status().isOk());
        return code;
    }

    private JsonNode tagInList(MockHttpSession session, String code) throws Exception {
        for (JsonNode tag : body(getJson("/api/tags", session).andExpect(status().isOk())).get("tags")) {
            if (code.equals(tag.get("code").asText())) {
                return tag;
            }
        }
        return null;
    }

    private static final String FINDER_A = "finder-aaaa-1111";
    private static final String FINDER_B = "finder-bbbb-2222";

    private Map<String, Object> finderMessage(String finderId, String text) {
        return Map.of("from", "finder", "finderId", finderId, "name", "Meera", "text", text);
    }

    // ---- health and plumbing -------------------------------------------------------------------------------

    @Test
    void healthAndErrorShapes() throws Exception {
        getJson("/api/health", null).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ok"));
        getJson("/api/does-not-exist", null).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
        mvc.perform(post("/api/login").contentType(MediaType.APPLICATION_JSON).content("{ broken"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        getJson("/api/login", null).andExpect(status().isMethodNotAllowed()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
    }

    // ---- login, logout, sign up ---------------------------------------------------------------------------

    @Test
    void loginErrors() throws Exception {
        postJson("/api/login", Map.of("email", "nope", "password", "x"), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_USERNAME"));
        postJson("/api/login", Map.of("mobile", "123", "password", "x"), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_USERNAME"));
        postJson("/api/login", Map.of("password", "x"), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_USERNAME"));
        postJson("/api/login", Map.of("email", "priya@demo.com", "password", ""), null).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_PASSWORD"));
    }

    @Test
    void anUnknownAccountAndAWrongPasswordGetTheSameAnswer() throws Exception {
        String unknownEmail = postJson("/api/login", Map.of("email", "nobody@example.com", "password", "whatever1"), null)
                .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        String wrongPassword = postJson("/api/login", Map.of("email", "priya@demo.com", "password", "whatever1"), null)
                .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        String unknownMobile = postJson("/api/login", Map.of("mobile", "9000000099", "password", "whatever1"), null)
                .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();
        String tooLong = postJson("/api/login", Map.of("email", "priya@demo.com", "password", "x".repeat(100)), null)
                .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();

        assertEquals("{\"code\":\"INVALID_CREDENTIALS\"}", unknownEmail);
        assertEquals(unknownEmail, wrongPassword); // identical, so a stranger can't tell which emails are registered
        assertEquals(unknownEmail, unknownMobile);
        assertEquals(unknownEmail, tooLong);
    }

    @Test
    void loginWithEmailOrMobileStartsASessionAndNeverExposesThePassword() throws Exception {
        MvcResult byEmail = postJson("/api/login", Map.of("email", " Priya@Demo.com ", "password", "demo123"), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value("u1"))
                .andExpect(jsonPath("$.user.role").value("user"))
                .andExpect(jsonPath("$.user.mobile").value("9876543210"))
                .andExpect(jsonPath("$.user.password").doesNotExist())
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andReturn();
        MockHttpSession session = loggedIn(byEmail);
        getJson("/api/me", session).andExpect(status().isOk()).andExpect(jsonPath("$.user.email").value("priya@demo.com"));

        postJson("/api/login", Map.of("mobile", "9876543210", "password", "demo123"), null).andExpect(status().isOk()).andExpect(jsonPath("$.user.id").value("u1"));
        postJson("/api/login", Map.of("email", "admin@reunivo.app", "password", "admin123"), null).andExpect(jsonPath("$.user.role").value("admin"));
    }

    @Test
    void tooManyLoginAttemptsAreBlocked() throws Exception {
        for (int i = 0; i < 40; i++) {
            postJson("/api/login", Map.of("email", "ratelimit@example.com", "password", "x"), null).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        }
        postJson("/api/login", Map.of("email", "ratelimit@example.com", "password", "x"), null)
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("TOO_MANY_REQUESTS"));
    }

    @Test
    void meNeedsALogin() throws Exception {
        getJson("/api/me", null).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void signupChecksEveryField() throws Exception {
        Map<String, String> ok = Map.of("name", "Asha", "email", "asha.fields@example.com", "mobile", "9000000001", "password", "secret1");
        postJson("/api/signup", with(ok, "name", "   "), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_NAME"));
        postJson("/api/signup", with(ok, "email", "bad"), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_EMAIL"));
        postJson("/api/signup", with(ok, "mobile", "+919876543210"), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_MOBILE"));
        postJson("/api/signup", with(ok, "password", "abc"), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("WEAK_PASSWORD"));
        postJson("/api/signup", with(ok, "password", "x".repeat(80)), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("PASSWORD_TOO_LONG"));
        postJson("/api/signup", with(ok, "email", "priya@demo.com"), null).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("EMAIL_EXISTS"));
        postJson("/api/signup", with(ok, "mobile", "9876543210"), null).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("MOBILE_EXISTS"));
    }

    private static Map<String, String> with(Map<String, String> base, String key, String value) {
        java.util.HashMap<String, String> copy = new java.util.HashMap<>(base);
        copy.put(key, value);
        return copy;
    }

    @Test
    void signupCreatesANormalUserAndLogsThemIn() throws Exception {
        Account user = newUser();
        getJson("/api/me", user.session()).andExpect(status().isOk()).andExpect(jsonPath("$.user.email").value(user.email())).andExpect(jsonPath("$.user.role").value("user"));
        // the same details can log in again later
        postJson("/api/login", Map.of("email", user.email(), "password", "secret1"), null).andExpect(status().isOk());
        postJson("/api/login", Map.of("mobile", user.mobile(), "password", "secret1"), null).andExpect(status().isOk());
    }

    @Test
    void logoutEndsTheSessionOnTheServer() throws Exception {
        Account user = newUser();
        postJson("/api/logout", Map.of(), user.session()).andExpect(status().isOk()).andExpect(jsonPath("$.message").value("Logged out"));
        getJson("/api/me", user.session()).andExpect(status().isUnauthorized());
        postJson("/api/logout", Map.of(), null).andExpect(status().isOk()); // already logged out is fine
    }

    @Test
    void anIdentityHeaderFromTheBrowserIsNeverTrusted() throws Exception {
        // The frontend mock uses an x-user-id header. The real server ignores it completely.
        mvc.perform(get("/api/me").header("x-user-id", "a1")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/tags/generate").header("x-user-id", "a1").contentType(MediaType.APPLICATION_JSON).content("{\"lines\":[{\"size\":\"sticker-square-2\",\"qty\":1}]}"))
                .andExpect(status().isUnauthorized());
    }

    // ---- tags ----------------------------------------------------------------------------------------------

    @Test
    void whoSeesWhichTags() throws Exception {
        getJson("/api/tags", null).andExpect(status().isOk()).andExpect(jsonPath("$.tags").isEmpty());
        MockHttpSession priya = login("priya@demo.com", "demo123");
        getJson("/api/tags", priya).andExpect(jsonPath("$.tags[*].code", hasItem("RV-000000001"))).andExpect(jsonPath("$.tags[*].ownerId", everyItem(is("u1"))));
        getJson("/api/tags", admin()).andExpect(jsonPath("$.tags[*].code", hasItem("RV-000000004"))).andExpect(jsonPath("$.tags[*].code", hasItem("RV-000000007")));
    }

    @Test
    void onlyAnAdminCanGenerateTagsAndTheyContinueTheSequence() throws Exception {
        postJson("/api/tags/generate", batch("sticker-square-2", 1), null).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        postJson("/api/tags/generate", batch("sticker-square-2", 1), newUser().session()).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
        postJson("/api/tags/generate", batch("huge", 1), admin()).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        postJson("/api/tags/generate", batch("sticker-square-2", 0), admin()).andExpect(status().isBadRequest());
        postJson("/api/tags/generate", batch("sticker-square-2", 501), admin()).andExpect(status().isBadRequest());

        Map<String, Object> mixed = Map.of("lines", List.of(Map.of("size", "keychain-3", "qty", 2), Map.of("size", "bagtag-card", "qty", 1)));
        JsonNode tags = body(postJson("/api/tags/generate", mixed, admin()).andExpect(status().isCreated())).get("tags");
        assertEquals(3, tags.size());
        long first = Long.parseLong(tags.get(0).get("code").asText().substring(3));
        assertEquals(first + 1, Long.parseLong(tags.get(1).get("code").asText().substring(3)));
        assertEquals(first + 2, Long.parseLong(tags.get(2).get("code").asText().substring(3)));
        assertEquals("inactive", tags.get(0).get("status").asText());
        assertEquals("keychain-3", tags.get(0).get("size").asText());
        assertEquals("bagtag-card", tags.get(2).get("size").asText());
        assertTrue(tags.get(0).get("code").asText().matches("RV-\\d{9}"));
        assertTrue(tags.get(0).get("shortCode").asText().matches("[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{7}"));
    }

    @Test
    void anInactiveTagCantBeClaimedUntilAnAdminActivatesIt() throws Exception {
        Account owner = newUser();
        JsonNode tag = body(postJson("/api/tags/generate", batch("keychain-2", 1), admin())).at("/tags/0");
        String code = tag.get("code").asText();
        Map<String, Object> item = Map.of("name", "Keys", "category", "Keys");

        postJson("/api/tags/activate", Map.of("code", code, "item", item), owner.session()).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("TAG_INACTIVE"));
        getJson("/api/found/" + code, null).andExpect(jsonPath("$.tag.status").value("inactive"));
        postJson("/api/tags/ready", Map.of("codes", List.of(code)), owner.session()).andExpect(status().isForbidden());
        postJson("/api/tags/ready", Map.of("codes", List.of(code)), admin()).andExpect(status().isOk()).andExpect(jsonPath("$.tags[0].status").value("unassigned"));
        postJson("/api/tags/activate", Map.of("code", code, "item", item), owner.session()).andExpect(status().isOk());
    }

    @Test
    void thePrintedShortCodeLeadsToTheTag() throws Exception {
        JsonNode tag = body(postJson("/api/tags/generate", batch("sticker-circle-3", 1), admin())).at("/tags/0");

        getJson("/api/s/" + tag.get("shortCode").asText(), null).andExpect(status().isOk()).andExpect(jsonPath("$.code").value(tag.get("code").asText()));
        getJson("/api/s/RV-" + tag.get("shortCode").asText(), null).andExpect(jsonPath("$.code").value(tag.get("code").asText()));
        getJson("/api/s/AAAAAAA", null).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TAG_NOT_FOUND"));
        getJson("/api/s/bad", null).andExpect(status().isNotFound());
    }

    @Test
    void onlyAnAdminAssignsACodeToAnItem() throws Exception {
        String code = newUnassignedTag();
        Map<String, Object> yes = Map.of("assign", true, "item", "Keys", "context", "end_user");

        postJson("/api/tags/" + code + "/assign", yes, newUser().session()).andExpect(status().isForbidden());
        postJson("/api/tags/" + code + "/assign", Map.of("assign", true, "item", " ", "context", "end_user"), admin()).andExpect(status().isBadRequest());
        postJson("/api/tags/" + code + "/assign", Map.of("assign", true, "item", "Keys", "context", "boss"), admin()).andExpect(status().isBadRequest());
        postJson("/api/tags/" + code + "/assign", yes, admin()).andExpect(status().isOk())
                .andExpect(jsonPath("$.tag.assignment.item").value("Keys")).andExpect(jsonPath("$.tag.assignment.context").value("end_user"));
        postJson("/api/tags/" + code + "/assign", Map.of("assign", false), admin()).andExpect(jsonPath("$.tag.assignment").doesNotExist());
    }

    @Test
    void studioSettingsAreReadableByAnyoneAndSavedOnlyByAdmins() throws Exception {
        getJson("/api/settings/nope", null).andExpect(status().isNotFound());
        Map<String, Object> value = Map.of("value", Map.of("thankTitle", "Thank you!"));
        mvc.perform(put("/api/settings/lostfound").contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(value)))
                .andExpect(status().isUnauthorized());
        mvc.perform(put("/api/settings/lostfound").cookie(cookieOf(admin())).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(value)))
                .andExpect(status().isOk());
        mvc.perform(put("/api/settings/lostfound").cookie(cookieOf(admin())).contentType(MediaType.APPLICATION_JSON).content("{\"value\":[1]}"))
                .andExpect(status().isBadRequest());
        getJson("/api/settings/lostfound", null).andExpect(jsonPath("$.value.thankTitle").value("Thank you!"));
    }

    @Test
    void activatingATag() throws Exception {
        Account owner = newUser();
        Account other = newUser();
        String code = newUnassignedTag();
        Map<String, Object> item = Map.of("name", "  Gym bag ", "category", "Nonsense", "note", "Thanks!");

        postJson("/api/tags/activate", Map.of("code", code, "item", item), null).andExpect(status().isUnauthorized());
        postJson("/api/tags/activate", Map.of("code", code, "item", item), admin()).andExpect(status().isForbidden());
        postJson("/api/tags/activate", Map.of("code", code, "item", Map.of("name", "  ")), owner.session()).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_ITEM_NAME"));
        postJson("/api/tags/activate", Map.of("code", "RV-12", "item", item), owner.session()).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TAG_NOT_FOUND"));
        postJson("/api/tags/activate", Map.of("code", "RV-999999999", "item", item), owner.session()).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TAG_NOT_FOUND"));

        getJson("/api/tags/" + code, owner.session()).andExpect(status().isOk()).andExpect(jsonPath("$.tag.status").value("unassigned"));

        // the browser may claim another ownerId. The server uses the logged-in user.
        postJson("/api/tags/activate", Map.of("code", code, "ownerId", "u1", "item", item), owner.session())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tag.status").value("active"))
                .andExpect(jsonPath("$.tag.ownerId").value(owner.id()))
                .andExpect(jsonPath("$.tag.item.name").value("Gym bag"))
                .andExpect(jsonPath("$.tag.item.category").value("Other"))
                .andExpect(jsonPath("$.tag.item.note").value("Thanks!"));

        postJson("/api/tags/activate", Map.of("code", code, "item", item), other.session()).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("TAG_ALREADY_LINKED"));

        // someone else only learns the tag is taken. The owner sees everything.
        getJson("/api/tags/" + code, other.session()).andExpect(jsonPath("$.tag.status").value("active")).andExpect(jsonPath("$.tag.item").isEmpty()).andExpect(jsonPath("$.tag.ownerId").isEmpty());
        getJson("/api/tags/" + code, owner.session()).andExpect(jsonPath("$.tag.item.name").value("Gym bag"));
        getJson("/api/tags/" + code, null).andExpect(status().isUnauthorized());

        assertEquals("Gym bag", tagInList(owner.session(), code).at("/item/name").asText());
        assertNull(tagInList(other.session(), code));
    }

    @Test
    void updatingATagToReuseIt() throws Exception {
        Account owner = newUser();
        Account other = newUser();
        String code = activeTagFor(owner);
        Map<String, Object> newItem = Map.of("name", "Office laptop", "category", "Laptop", "note", "Reward!");

        postJson("/api/tags/" + code + "/update", Map.of("item", newItem), owner.session())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tag.item.name").value("Office laptop"))
                .andExpect(jsonPath("$.tag.item.category").value("Laptop"))
                .andExpect(jsonPath("$.tag.ownerId").value(owner.id()));
        assertEquals("Office laptop", tagInList(owner.session(), code).at("/item/name").asText());

        postJson("/api/tags/" + code + "/update", Map.of("item", Map.of("name", " ")), owner.session()).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_ITEM_NAME"));
        postJson("/api/tags/" + code + "/update", Map.of("item", newItem), other.session()).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
        postJson("/api/tags/" + code + "/update", Map.of("item", newItem), admin()).andExpect(status().isForbidden()); // even an admin can't edit someone else's tag
        postJson("/api/tags/" + code + "/update", Map.of("item", newItem), null).andExpect(status().isUnauthorized());
        postJson("/api/tags/" + newUnassignedTag() + "/update", Map.of("item", newItem), owner.session()).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("TAG_NOT_ACTIVE"));
        postJson("/api/tags/RV-999999999/update", Map.of("item", newItem), owner.session()).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TAG_NOT_FOUND"));
    }

    // ---- the public finder side ---------------------------------------------------------------------------

    @Test
    void theFinderPageShowsOnlyWhatAStrangerMaySee() throws Exception {
        Account owner = newUser();
        String code = activeTagFor(owner);
        postJson("/api/tags/" + code + "/events", Map.of("event", Map.of("type", "scan", "place", "Somewhere")), null).andExpect(status().isOk());

        getJson("/api/found/" + code, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tag.status").value("active"))
                .andExpect(jsonPath("$.tag.item.name").value("Test item"))
                .andExpect(jsonPath("$.tag.item.note").value("hello"))
                .andExpect(jsonPath("$.tag.ownerId").isEmpty())
                .andExpect(jsonPath("$.tag.events").isEmpty())
                .andExpect(jsonPath("$.tag.batch").isEmpty());
        getJson("/api/found/" + code, owner.session()).andExpect(jsonPath("$.tag.ownerId").value(owner.id()));
        getJson("/api/found/" + code, newUser().session()).andExpect(jsonPath("$.tag.ownerId").isEmpty());

        getJson("/api/found/" + newUnassignedTag(), null).andExpect(status().isOk()).andExpect(jsonPath("$.tag.status").value("unassigned")).andExpect(jsonPath("$.tag.item").isEmpty());
        getJson("/api/found/RV-999999999", null).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TAG_NOT_FOUND"));
        getJson("/api/found/RV-12", null).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TAG_NOT_FOUND"));
    }

    @Test
    void findersScansAndMessagesReachTheOwnersActivity() throws Exception {
        Account owner = newUser();
        String code = activeTagFor(owner);

        postJson("/api/tags/" + code + "/events", Map.of("event", Map.of("type", "scan", "place", "Near 28.61, 77.21 (approx.)")), null).andExpect(status().isOk()).andExpect(jsonPath("$.ok").value(true));
        postJson("/api/tags/" + code + "/events", Map.of("event", Map.of("type", "message", "finder", "Meera", "text", "Left it at the desk.", "place", "Café", "at", "1999-01-01")), null).andExpect(status().isOk());

        JsonNode events = tagInList(owner.session(), code).get("events");
        assertEquals(2, events.size());
        assertEquals("message", events.get(0).get("type").asText()); // newest first
        assertEquals("Left it at the desk.", events.get(0).get("text").asText());
        assertEquals("Meera", events.get(0).get("finder").asText());
        assertNotEquals("1999-01-01", events.get(0).get("at").asText()); // the server sets the time
        assertEquals("scan", events.get(1).get("type").asText());
        assertFalse(events.get(1).has("text")); // fields that don't apply are left out

        postJson("/api/tags/" + code + "/events", Map.of("event", Map.of("type", "hack")), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        postJson("/api/tags/" + code + "/events", Map.of("event", Map.of("type", "message", "text", "  ")), null).andExpect(status().isBadRequest());
        // unknown or unlinked tags are ignored silently, so this can't be used to discover codes
        postJson("/api/tags/RV-999999999/events", Map.of("event", Map.of("type", "scan")), null).andExpect(status().isOk());
        postJson("/api/tags/" + newUnassignedTag() + "/events", Map.of("event", Map.of("type", "scan")), null).andExpect(status().isOk());
    }

    // ---- chat ----------------------------------------------------------------------------------------------

    @Test
    void chatKeepsEachFindersThreadPrivateAndOnlyTheOwnerCanReply() throws Exception {
        Account owner = newUser();
        Account other = newUser();
        String code = activeTagFor(owner);
        String url = "/api/chats/" + code;

        postJson(url + "/messages", finderMessage(FINDER_A, "Found it"), null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message.from").value("finder"))
                .andExpect(jsonPath("$.message.name").value("Meera"))
                .andExpect(jsonPath("$.message.id").isNotEmpty());
        postJson(url + "/messages", finderMessage(FINDER_B, "Hello"), null).andExpect(status().isCreated());

        // a finder sees only their own thread
        getJson(url + "?finderId=" + FINDER_A, null).andExpect(status().isOk()).andExpect(jsonPath("$.messages.length()").value(1)).andExpect(jsonPath("$.messages[0].text").value("Found it"));
        getJson(url + "?finderId=" + FINDER_B, null).andExpect(jsonPath("$.messages.length()").value(1)).andExpect(jsonPath("$.messages[0].text").value("Hello"));

        // the owner sees every thread, but never a finder's private id
        String ownerView = getJson(url, owner.session()).andExpect(status().isOk()).andExpect(jsonPath("$.messages.length()").value(2)).andExpect(jsonPath("$.messages[*].finderId", everyItem(startsWith("t-"))))
                .andReturn().getResponse().getContentAsString();
        assertFalse(ownerView.contains(FINDER_A));
        assertFalse(ownerView.contains(FINDER_B));
        getJson(url, null).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        getJson(url, other.session()).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));

        // the owner replies into one thread, using the thread id
        String threadOfA = body(getJson(url, owner.session())).get("messages").get(0).get("finderId").asText();
        postJson(url + "/messages", Map.of("from", "owner", "to", threadOfA, "text", "On my way"), owner.session())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message.from").value("owner"))
                .andExpect(jsonPath("$.message.finderId").value(threadOfA));
        getJson(url + "?finderId=" + FINDER_A, null).andExpect(jsonPath("$.messages.length()").value(2)).andExpect(jsonPath("$.messages[1].text").value("On my way"));
        getJson(url + "?finderId=" + FINDER_B, null).andExpect(jsonPath("$.messages.length()").value(1));

        // nobody else can reply as the owner
        postJson(url + "/messages", Map.of("from", "owner", "to", threadOfA, "text", "hi"), null).andExpect(status().isUnauthorized());
        postJson(url + "/messages", Map.of("from", "owner", "to", threadOfA, "text", "hi"), other.session()).andExpect(status().isForbidden());
        postJson(url + "/messages", Map.of("from", "owner", "to", "t-unknown", "text", "hi"), owner.session()).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("UNKNOWN_THREAD"));
    }

    @Test
    void chatChecksTheMessageAndWhoIsSending() throws Exception {
        String code = activeTagFor(newUser());
        String url = "/api/chats/" + code + "/messages";

        postJson(url, finderMessage(FINDER_A, "   "), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("MESSAGE_EMPTY"));
        postJson(url, finderMessage(FINDER_A, "x".repeat(1001)), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("MESSAGE_TOO_LONG"));
        postJson(url, finderMessage("short", "hi"), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_FINDER"));
        postJson(url, Map.of("from", "admin", "finderId", FINDER_A, "text", "hi"), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_SENDER"));
        getJson("/api/chats/" + code + "?finderId=bad!", null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_FINDER"));

        // unlinked or malformed tags have no chat
        postJson("/api/chats/" + newUnassignedTag() + "/messages", finderMessage(FINDER_A, "hi"), null).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TAG_NOT_FOUND"));
        postJson("/api/chats/RV-12/messages", finderMessage(FINDER_A, "hi"), null).andExpect(status().isNotFound());

        // the server sets the id and time, and cleans control characters
        MvcResult forged = postJson(url, Map.of("from", "finder", "finderId", FINDER_A, "text", "ok\u0000\u0007 text", "id", "forged", "at", "1999-01-01"), null).andExpect(status().isCreated()).andReturn();
        JsonNode message = json.readTree(forged.getResponse().getContentAsString()).get("message");
        assertNotEquals("forged", message.get("id").asText());
        assertNotEquals("1999-01-01", message.get("at").asText());
        assertEquals("ok   text", message.get("text").asText());
    }

    @Test
    void aFinderCantFloodTheChat() throws Exception {
        String code = activeTagFor(newUser());
        String url = "/api/chats/" + code + "/messages";
        for (int i = 0; i < 30; i++) {
            postJson(url, finderMessage("flood-finder-1", "message " + i), null).andExpect(status().isCreated());
        }
        postJson(url, finderMessage("flood-finder-1", "one too many"), null).andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code").value("TOO_MANY_REQUESTS"));
        postJson(url, finderMessage("calm-finder-22", "hello"), null).andExpect(status().isCreated()); // other people are not affected
    }

    // ---- location ------------------------------------------------------------------------------------------

    @Test
    void sendLocationStoresOnlyAnApproximatePosition() throws Exception {
        long before = locations.count();
        postJson("/api/sendlocation", Map.of("code", "RV-000000001", "lat", 28.613939, "lng", 77.209021), null).andExpect(status().isCreated()).andExpect(jsonPath("$.ok").value(true));
        Map<String, Object> noTag = new java.util.HashMap<>();
        noTag.put("code", null);
        noTag.put("lat", -33.87);
        noTag.put("lng", 151.21);
        postJson("/api/sendlocation", noTag, null).andExpect(status().isCreated());

        assertEquals(before + 2, locations.count());
        List<LocationRecord> newest = locations.findLatest(2); // newest first
        LocationRecord withTag = newest.get(1);
        assertEquals("RV-000000001", withTag.code());
        assertEquals(28.61, withTag.lat()); // rounded by the server, never the exact position
        assertEquals(77.21, withTag.lng());
        assertNull(newest.get(0).code());
    }

    @Test
    void sendLocationRejectsImpossibleValues() throws Exception {
        long before = locations.count();
        for (Map<String, Object> bad : List.of(
                Map.<String, Object>of("lat", 200, "lng", 10),
                Map.<String, Object>of("lat", 10, "lng", -181),
                Map.<String, Object>of("lat", 10),
                Map.<String, Object>of("code", "RV-12", "lat", 1, "lng", 1))) {
            postJson("/api/sendlocation", bad, null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_LOCATION"));
        }
        postJson("/api/sendlocation", Map.of("lat", "x", "lng", 1), null).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        assertEquals(before, locations.count()); // nothing bad was stored
    }
}
