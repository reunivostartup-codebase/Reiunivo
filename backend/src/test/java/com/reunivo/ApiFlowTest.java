package com.reunivo;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.reunivo.location.entity.LocationRecord;
import com.reunivo.location.repository.LocationRepository;
import com.reunivo.tag.entity.Tag;
import com.reunivo.tag.repository.TagRepository;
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
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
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

    @Autowired
    TagRepository tagRepository;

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
                .andExpect(jsonPath("$.user.role").value("user")).andExpect(jsonPath("$.user.isAdmin").value(false))
                .andExpect(jsonPath("$.user.mobile").value("9876543210"))
                .andExpect(jsonPath("$.user.password").doesNotExist())
                .andExpect(jsonPath("$.user.passwordHash").doesNotExist())
                .andReturn();
        MockHttpSession session = loggedIn(byEmail);
        getJson("/api/me", session).andExpect(status().isOk()).andExpect(jsonPath("$.user.email").value("priya@demo.com"));

        postJson("/api/login", Map.of("mobile", "9876543210", "password", "demo123"), null).andExpect(status().isOk()).andExpect(jsonPath("$.user.id").value("u1"));
        postJson("/api/login", Map.of("email", "admin@reunivo.app", "password", "admin123"), null).andExpect(jsonPath("$.user.role").value("admin"))
                .andExpect(jsonPath("$.user.isAdmin").value(true)).andExpect(jsonPath("$.user.superAdmin").value(true));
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
    void onlyAnAdminCanAskForShortLinksBeforePrinting() throws Exception {
        Map<String, Object> one = Map.of("codes", List.of("RV-000000001"));
        postJson("/api/tags/short-links", one, null).andExpect(status().isUnauthorized());
        postJson("/api/tags/short-links", one, newUser().session()).andExpect(status().isForbidden());
        postJson("/api/tags/short-links", Map.of("codes", List.of()), admin()).andExpect(status().isBadRequest());
        List<String> many = java.util.stream.IntStream.rangeClosed(1, 21).mapToObj(i -> String.format("RV-%09d", i)).toList();
        postJson("/api/tags/short-links", Map.of("codes", many), admin()).andExpect(status().isBadRequest());
        postJson("/api/tags/short-links", Map.of("codes", List.of("RV-999999999")), admin()).andExpect(status().isNotFound());
        // Short links are off in tests (no is.gd calls): the tag comes back as it is, with its shortUrl field.
        postJson("/api/tags/short-links", one, admin()).andExpect(status().isOk())
                .andExpect(jsonPath("$.tags[0].code").value("RV-000000001")).andExpect(jsonPath("$.tags[0].shortUrl").doesNotExist());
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
        assertEquals("inactive", tags.get(0).get("status").asText()); // waits for an admin to activate it
        assertEquals("keychain-3", tags.get(0).get("size").asText());
        assertEquals("bagtag-card", tags.get(2).get("size").asText());
        assertTrue(tags.get(0).get("code").asText().matches("RV-\\d{9}"));
        assertTrue(tags.get(0).get("shortCode").asText().matches("[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{7}"));
    }

    @Test
    void aNewCodeCanBeClaimedOnlyAfterAnAdminActivatesIt() throws Exception {
        Account owner = newUser();
        JsonNode made = body(postJson("/api/tags/generate", batch("keychain-2", 2), admin())).get("tags");
        String code = made.get(0).get("code").asText();
        String other = made.get(1).get("code").asText();
        Map<String, Object> item = Map.of("name", "Keys", "category", "Keys");

        getJson("/api/found/" + code, null).andExpect(jsonPath("$.tag.status").value("inactive"));
        postJson("/api/tags/activate", Map.of("code", code, "item", item), owner.session())
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("TAG_INACTIVE"));

        // only admins activate, and only the codes they selected
        postJson("/api/tags/ready", Map.of("codes", List.of(code)), owner.session()).andExpect(status().isForbidden());
        postJson("/api/tags/ready", Map.of("codes", List.of("nope")), admin()).andExpect(status().isBadRequest());
        postJson("/api/tags/ready", Map.of("codes", List.of(code)), admin()).andExpect(status().isOk())
                .andExpect(jsonPath("$.tags[0].status").value("unassigned"));
        getJson("/api/tags/" + other, admin()).andExpect(jsonPath("$.tag.status").value("inactive"));

        postJson("/api/tags/activate", Map.of("code", code, "item", item), owner.session())
                .andExpect(status().isOk()).andExpect(jsonPath("$.tag.ownerId").value(owner.id()));
        // activating a code that is already in use changes nothing
        postJson("/api/tags/ready", Map.of("codes", List.of(code)), admin()).andExpect(jsonPath("$.tags[0].status").value("active"));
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
        postJson("/api/tags/" + code + "/assign", Map.of("assign", true, "item", "Keys"), admin())
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_ASSIGN_CONTEXT"));
        postJson("/api/tags/" + code + "/assign", Map.of("assign", true, "item", "Keys", "context", "someone"), admin()).andExpect(status().isBadRequest());
        postJson("/api/tags/" + code + "/assign", yes, admin()).andExpect(status().isOk())
                .andExpect(jsonPath("$.tag.assignment.item").value("Keys")).andExpect(jsonPath("$.tag.assignment.context").value("end_user"));
        postJson("/api/tags/" + code + "/assign", Map.of("assign", true, "item", "Keys", "context", "admin_test"), admin())
                .andExpect(jsonPath("$.tag.assignment.context").value("admin_test"));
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
        // admins use the same activation as everyone else (their own tags), on a code of their own
        postJson("/api/tags/activate", Map.of("code", newUnassignedTag(), "item", item), admin()).andExpect(status().isOk()).andExpect(jsonPath("$.tag.status").value("active"));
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

    // ---- Report Found, masked calls and the item illustration ------------------------------------------------

    /** A finder's POST from its own address, so these tests never share a rate-limit counter with others. */
    private ResultActions postFrom(String address, String url, Object body) throws Exception {
        return mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body))
                .with(request -> {
                    request.setRemoteAddr(address);
                    return request;
                }));
    }

    private String activeTagWithCategory(Account owner, String name, String category) throws Exception {
        String code = newUnassignedTag();
        postJson("/api/tags/activate", Map.of("code", code, "item", Map.of("name", name, "category", category)), owner.session()).andExpect(status().isOk());
        return code;
    }

    @Test
    void theFinderPageNamesTheItemIllustrationAndWhetherCallingWorks() throws Exception {
        Account owner = newUser();
        getJson("/api/found/" + activeTagWithCategory(owner, "Home Keys", "Keys"), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tag.item.name").value("Home Keys"))
                .andExpect(jsonPath("$.tag.item.category").value("Keys"))
                .andExpect(jsonPath("$.visual").value("keys"))
                .andExpect(jsonPath("$.canCall").value(true)); // the local profile logs calls instead of ringing
        getJson("/api/found/" + activeTagWithCategory(owner, "Bike helmet", "Helmets"), null).andExpect(jsonPath("$.visual").value("helmet"));
        getJson("/api/found/" + activeTagWithCategory(owner, "Gym bottle", "Water bottles"), null).andExpect(jsonPath("$.visual").value("bottle"));
        getJson("/api/found/" + activeTagFor(owner), null).andExpect(jsonPath("$.visual").value("tag")); // Backpacks: the neutral tag
        getJson("/api/found/" + newUnassignedTag(), null).andExpect(jsonPath("$.visual").value("tag")).andExpect(jsonPath("$.canCall").value(false));
    }

    @Test
    void reportFoundTellsTheOwnerWhereTheItemIs() throws Exception {
        Account owner = newUser();
        String code = activeTagWithCategory(owner, "Home Keys", "Keys");
        String finder = "finder-report-" + COUNTER.incrementAndGet();
        long before = locations.count();

        JsonNode sent = body(postFrom("10.9.0.1", "/api/found/" + code + "/report",
                Map.of("finderId", finder, "name", "Meera", "lat", 28.613939, "lng", 77.209021, "accuracy", 23.4))
                .andExpect(status().isCreated()));
        String text = sent.at("/message/text").asText();
        assertEquals("finder", sent.at("/message/from").asText());
        assertEquals("📍 I found your Home Keys. My current location: https://maps.google.com/?q=28.6139,77.2090 (within about 20 m)", text);

        // The owner sees it in their chat with this finder, and in the tag's activity. The stored location is rounded.
        JsonNode ownerView = body(getJson("/api/chats/" + code, owner.session()).andExpect(status().isOk()));
        assertEquals(text, ownerView.at("/messages/0/text").asText());
        assertEquals(before + 1, locations.count());
        assertEquals(28.61, locations.findLatest(1).get(0).lat());
        JsonNode event = tagInList(owner.session(), code).get("events").get(0);
        assertEquals("message", event.get("type").asText());
        assertEquals("Near 28.6139, 77.2090", event.get("place").asText());
        assertEquals("Meera", event.get("finder").asText());

        // Location refused: a typed place works instead, and no position is stored.
        postFrom("10.9.0.1", "/api/found/" + code + "/report", Map.of("finderId", finder, "place", "Metro Gate 3"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.message.text").value("📍 I found your Home Keys. I'm at: Metro Gate 3"));
        assertEquals(before + 1, locations.count());
        body(getJson("/api/chats/" + code + "?finderId=" + finder, null)).get("messages").forEach(m -> assertEquals("finder", m.get("from").asText()));

        postFrom("10.9.0.2", "/api/found/" + code + "/report", Map.of("finderId", finder, "place", "  ")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_LOCATION"));
        postFrom("10.9.0.2", "/api/found/" + code + "/report", Map.of("finderId", finder, "lat", 200, "lng", 1, "place", "x")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_LOCATION"));
        postFrom("10.9.0.2", "/api/found/" + code + "/report", Map.of("finderId", "bad", "place", "Desk")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_FINDER"));
        postFrom("10.9.0.2", "/api/found/" + newUnassignedTag() + "/report", Map.of("finderId", finder, "place", "Desk")).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("TAG_NOT_FOUND"));
        assertEquals(before + 1, locations.count());
    }

    @Test
    void maskedCallsNeedAValidNumberAndNeverShowTheOwnersNumber() throws Exception {
        Account owner = newUser();
        String code = activeTagFor(owner);
        String finder = "finder-call-" + COUNTER.incrementAndGet();

        String answer = postFrom("10.9.1.1", "/api/found/" + code + "/call", Map.of("finderId", finder, "phone", "+91 98765-43210"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.status").value("connecting"))
                .andReturn().getResponse().getContentAsString();
        assertFalse(answer.contains(owner.mobile()));
        assertFalse(body(getJson("/api/found/" + code, null)).toString().contains(owner.mobile()));

        postFrom("10.9.1.2", "/api/found/" + code + "/call", Map.of("finderId", finder, "phone", "12345")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_MOBILE"));
        postFrom("10.9.1.2", "/api/found/" + code + "/call", Map.of("finderId", finder, "phone", owner.mobile())).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_MOBILE"));
        postFrom("10.9.1.2", "/api/found/" + code + "/call", Map.of("finderId", "x", "phone", "9876543210")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_FINDER"));
        postFrom("10.9.1.3", "/api/found/" + newUnassignedTag() + "/call", Map.of("finderId", finder, "phone", "9876543210")).andExpect(status().isNotFound());

        // A finder can't use the button to ring an owner over and over.
        for (int i = 0; i < 2; i++) {
            postFrom("10.9.1.4", "/api/found/" + code + "/call", Map.of("finderId", finder, "phone", "9876543210")).andExpect(status().isAccepted());
        }
        postFrom("10.9.1.5", "/api/found/" + code + "/call", Map.of("finderId", finder, "phone", "9876543210")).andExpect(status().isTooManyRequests());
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
    void theOwnerInboxHasEveryThreadOnEveryOwnTag() throws Exception {
        var owner = newUser();
        var other = newUser();
        String keys = activeTagFor(owner);
        String bag = activeTagFor(owner);
        String notMine = activeTagFor(other);
        postJson("/api/chats/" + keys + "/messages", finderMessage(FINDER_A, "Found your keys"), null).andExpect(status().isCreated());
        postJson("/api/chats/" + bag + "/messages", finderMessage(FINDER_B, "Found your bag"), null).andExpect(status().isCreated());
        postJson("/api/chats/" + notMine + "/messages", finderMessage(FINDER_A, "Not for you"), null).andExpect(status().isCreated());

        String inbox = getJson("/api/chats", owner.session()).andExpect(status().isOk())
                .andExpect(jsonPath("$.messages.length()").value(2))
                .andExpect(jsonPath("$.messages[0].code").value(keys))
                .andExpect(jsonPath("$.messages[1].code").value(bag))
                .andExpect(jsonPath("$.messages[*].finderId", everyItem(startsWith("t-"))))
                .andReturn().getResponse().getContentAsString();
        assertFalse(inbox.contains(FINDER_A));
        assertFalse(inbox.contains("Not for you"));
        getJson("/api/chats", null).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void anAdminCanDeleteCodesGeneratedByMistakeButNeverALinkedTag() throws Exception {
        var owner = newUser();
        String linked = activeTagFor(owner);
        String ready = newUnassignedTag();
        JsonNode made = body(postJson("/api/tags/generate", Map.of("lines", List.of(Map.of("size", "keychain-3", "qty", 2))), admin()).andExpect(status().isCreated()));
        String inactiveA = made.get("tags").get(0).get("code").asText();
        String inactiveB = made.get("tags").get(1).get("code").asText();
        var codes = Map.of("codes", List.of(inactiveA, inactiveB, ready, linked));

        postJson("/api/tags/delete", codes, null).andExpect(status().isUnauthorized());
        postJson("/api/tags/delete", codes, owner.session()).andExpect(status().isForbidden());
        postJson("/api/tags/delete", Map.of("codes", List.of("nope")), admin()).andExpect(status().isBadRequest());

        postJson("/api/tags/delete", codes, admin()).andExpect(status().isOk())
                .andExpect(jsonPath("$.deleted.length()").value(3))
                .andExpect(jsonPath("$.kept[0]").value(linked));
        getJson("/api/tags/" + inactiveA, admin()).andExpect(status().isNotFound());
        getJson("/api/tags/" + ready, admin()).andExpect(status().isNotFound());
        getJson("/api/tags/" + linked, owner.session()).andExpect(status().isOk()).andExpect(jsonPath("$.tag.status").value("active"));

        // the numbers are never handed out again
        String next = body(postJson("/api/tags/generate", Map.of("lines", List.of(Map.of("size", "keychain-3", "qty", 1))), admin())).get("tags").get(0).get("code").asText();
        assertTrue(Long.parseLong(next.substring(3)) > Long.parseLong(inactiveB.substring(3)));
    }

    @Test
    void theSuperAdminManagesAdminsAndTheirQrAccess() throws Exception {
        var helper = newUser();
        var generate = Map.of("lines", List.of(Map.of("size", "keychain-3", "qty", 3)));

        // the demo admin is the super admin locally
        getJson("/api/me", admin()).andExpect(jsonPath("$.user.isAdmin").value(true)).andExpect(jsonPath("$.user.superAdmin").value(true)).andExpect(jsonPath("$.user.canGenerate").value(true));
        getJson("/api/me", helper.session()).andExpect(jsonPath("$.user.superAdmin").value(false)).andExpect(jsonPath("$.user.canGenerate").value(false));

        // only the super admin sees the team
        getJson("/api/admin/team", null).andExpect(status().isUnauthorized());
        getJson("/api/admin/team", helper.session()).andExpect(status().isForbidden());
        postJson("/api/tags/generate", generate, helper.session()).andExpect(status().isForbidden());

        // promote: the new admin can generate straight away, and their codes are counted
        postJson("/api/admin/team/" + helper.id(), Map.of("role", "admin"), admin()).andExpect(status().isOk())
                .andExpect(jsonPath("$.member.role").value("admin")).andExpect(jsonPath("$.member.isAdmin").value(true))
                .andExpect(jsonPath("$.member.canGenerate").value(true));
        getJson("/api/me", helper.session()).andExpect(jsonPath("$.user.isAdmin").value(true)); // the Admin view turns on
        JsonNode made = body(postJson("/api/tags/generate", generate, helper.session()).andExpect(status().isCreated()));
        String batch = made.get("tags").get(0).get("batch").asText();
        JsonNode team = body(getJson("/api/admin/team", admin()).andExpect(status().isOk()));
        JsonNode me = null;
        for (JsonNode m : team.get("members")) if (m.get("id").asText().equals(helper.id())) me = m;
        assertEquals(3, me.get("generated").asLong());
        assertEquals(batch, me.get("batches").get(0).get("batch").asText());

        // switch QR generation off: a clear error, and the admin keeps the rest of the studio
        postJson("/api/admin/team/" + helper.id(), Map.of("canGenerate", false), admin()).andExpect(jsonPath("$.member.canGenerate").value(false));
        postJson("/api/tags/generate", generate, helper.session()).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("GENERATE_NOT_ALLOWED"));
        getJson("/api/me", helper.session()).andExpect(jsonPath("$.user.canGenerate").value(false)).andExpect(jsonPath("$.user.role").value("admin"));

        // demote back to a user
        postJson("/api/admin/team/" + helper.id(), Map.of("role", "user"), admin()).andExpect(jsonPath("$.member.role").value("user"));
        postJson("/api/tags/generate", generate, helper.session()).andExpect(status().isForbidden());

        // the super admin can't be changed, and bad input is refused
        JsonNode superAdmin = body(getJson("/api/me", admin())).get("user");
        postJson("/api/admin/team/" + superAdmin.get("id").asText(), Map.of("role", "user"), admin()).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("CANT_CHANGE_SUPER_ADMIN"));
        postJson("/api/admin/team/" + helper.id(), Map.of("role", "boss"), admin()).andExpect(status().isBadRequest());
        postJson("/api/admin/team/nobody", Map.of("role", "admin"), admin()).andExpect(status().isNotFound());
    }

    @Test
    void browsersSubscribeToScanAlerts() throws Exception {
        var owner = newUser();
        String key = body(getJson("/api/push/key", null).andExpect(status().isOk())).get("key").asText();
        assertEquals(87, key.length());

        var good = Map.of("endpoint", "https://fcm.googleapis.com/fcm/send/abc", "keys", Map.of("p256dh",
                "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", "auth", "BTBZMqHH6r4Tts7J_aSIgg"));
        postJson("/api/push/subscribe", good, null).andExpect(status().isUnauthorized());
        postJson("/api/push/subscribe", good, owner.session()).andExpect(status().isCreated());
        postJson("/api/push/subscribe", Map.of("endpoint", "https://evil.example/x", "keys", good.get("keys")), owner.session())
                .andExpect(status().isBadRequest());
        postJson("/api/push/subscribe", Map.of("endpoint", "https://fcm.googleapis.com/x"), owner.session()).andExpect(status().isBadRequest());
        postJson("/api/push/unsubscribe", Map.of("endpoint", "https://fcm.googleapis.com/fcm/send/abc"), owner.session()).andExpect(status().isOk());
    }

    @Test
    void theOwnerCanMarkAnItemLostAndFound() throws Exception {
        var owner = newUser();
        var other = newUser();
        String code = activeTagFor(owner);
        String url = "/api/tags/" + code + "/lost";

        postJson(url, Map.of("lost", true), owner.session()).andExpect(status().isOk()).andExpect(jsonPath("$.tag.lostSince").isNotEmpty());
        String since = body(getJson("/api/tags/" + code, owner.session())).get("tag").get("lostSince").asText();
        postJson(url, Map.of("lost", true), owner.session()).andExpect(jsonPath("$.tag.lostSince").value(since)); // keeps the first report
        getJson("/api/found/" + code, null).andExpect(jsonPath("$.tag.lostSince").value(since)); // the finder sees it is missed

        postJson(url, Map.of("lost", true), null).andExpect(status().isUnauthorized());
        postJson(url, Map.of("lost", false), other.session()).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("FORBIDDEN"));
        postJson("/api/tags/" + newUnassignedTag() + "/lost", Map.of("lost", true), owner.session()).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("TAG_NOT_ACTIVE"));

        postJson(url, Map.of("lost", false), owner.session()).andExpect(status().isOk()).andExpect(jsonPath("$.tag.lostSince").isEmpty());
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

    /** A request that seems to come from this visitor address, so rate-limit tests don't affect the others. */
    private static MockHttpServletRequestBuilder from(MockHttpServletRequestBuilder request, String address) {
        return request.with(r -> {
            r.setRemoteAddr(address);
            return r;
        });
    }

    @Test
    void aFinderCantFloodAnOwnerByInventingNewFinderIds() throws Exception {
        String url = "/api/chats/" + activeTagFor(newUser()) + "/messages";
        for (int i = 0; i < 60; i++) {
            mvc.perform(from(post(url), "10.0.0.61").contentType(MediaType.APPLICATION_JSON)
                    .content(json.writeValueAsString(finderMessage("rotating-finder-" + i, "spam " + i)))).andExpect(status().isCreated());
        }
        mvc.perform(from(post(url), "10.0.0.61").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(finderMessage("rotating-finder-x", "spam")))).andExpect(status().isTooManyRequests());
        postJson(url, finderMessage("calm-finder-33", "hello"), null).andExpect(status().isCreated()); // other visitors are not affected
    }

    @Test
    void theFinderPageCantBeUsedToReadEveryTagInOneGo() throws Exception {
        for (int i = 0; i < 60; i++) {
            mvc.perform(from(get("/api/found/RV-000000001"), "10.0.0.62")).andExpect(status().isOk());
        }
        mvc.perform(from(get("/api/found/RV-000000002"), "10.0.0.62")).andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("TOO_MANY_REQUESTS"));
    }

    @Test
    void aScanOrMessageOnATagWithoutAnItemStillWorks() throws Exception {
        // Activation always saves an item, but older rows might not have one. The owner's alert must not break the request.
        var owner = newUser();
        String code = tagRepository.reserveCodes(1).get(0);
        tagRepository.insert(new Tag(code, null, null, "keychain-3", Tag.ACTIVE, owner.id(), "B-OLD", java.time.Instant.now(), null, null, List.of(), null));

        postJson("/api/tags/" + code + "/events", Map.of("event", Map.of("type", "scan", "place", "Gate 2")), null).andExpect(status().isOk());
        postJson("/api/chats/" + code + "/messages", finderMessage(FINDER_A, "Found it"), null).andExpect(status().isCreated());
    }

    @Test
    void aHugeRequestBodyIsRefusedBeforeAnythingElse() throws Exception {
        String huge = "{\"value\":{\"x\":\"" + "a".repeat(2_100_000) + "\"}}";
        mvc.perform(put("/api/settings/design").contentType(MediaType.APPLICATION_JSON).content(huge))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_REQUEST"));
        // a big but allowed setting (an uploaded graphic) still saves
        String big = "{\"value\":{\"x\":\"" + "a".repeat(500_000) + "\"}}";
        mvc.perform(put("/api/settings/design").cookie(cookieOf(admin())).contentType(MediaType.APPLICATION_JSON).content(big))
                .andExpect(status().isOk());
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

    // ---- profile -------------------------------------------------------------------------------------------

    @Test
    void aUserCanEditTheirOwnProfileWithTheSignUpRules() throws Exception {
        Account me = newUser();
        Account other = newUser();
        long n = COUNTER.incrementAndGet();
        Map<String, Object> changes = Map.of("name", "  Priya  S ", "email", "Priya" + n + "@Example.com", "mobile", String.valueOf(n));

        postJson("/api/me", changes, null).andExpect(status().isUnauthorized());
        postJson("/api/me", changes, me.session()).andExpect(status().isOk())
                .andExpect(jsonPath("$.user.name").value("Priya  S"))
                .andExpect(jsonPath("$.user.email").value("priya" + n + "@example.com")) // stored in lower case
                .andExpect(jsonPath("$.user.mobile").value(String.valueOf(n)));
        getJson("/api/me", me.session()).andExpect(jsonPath("$.user.email").value("priya" + n + "@example.com"));
        // Keeping your own email and mobile is fine; taking someone else's is not.
        postJson("/api/me", changes, me.session()).andExpect(status().isOk());
        postJson("/api/me", Map.of("name", "X", "email", other.email(), "mobile", String.valueOf(n)), me.session())
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("EMAIL_EXISTS"));
        postJson("/api/me", Map.of("name", "X", "email", "x" + n + "@example.com", "mobile", other.mobile()), me.session())
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("MOBILE_EXISTS"));
        postJson("/api/me", Map.of("name", "", "email", "x" + n + "@example.com", "mobile", String.valueOf(n)), me.session())
                .andExpect(jsonPath("$.code").value("INVALID_NAME"));
        postJson("/api/me", Map.of("name", "X", "email", "nope", "mobile", String.valueOf(n)), me.session())
                .andExpect(jsonPath("$.code").value("INVALID_EMAIL"));
        postJson("/api/me", Map.of("name", "X", "email", "x" + n + "@example.com", "mobile", "123"), me.session())
                .andExpect(jsonPath("$.code").value("INVALID_MOBILE"));
    }

    @Test
    void theSuperAdminCantChangeTheEmailThatMakesThemSuperAdmin() throws Exception {
        JsonNode admin = body(getJson("/api/me", admin())).get("user");
        postJson("/api/me", Map.of("name", admin.get("name").asText(), "email", "someone.else@example.com", "mobile", admin.get("mobile").asText()), admin())
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("CANT_CHANGE_SUPER_ADMIN"));
        getJson("/api/me", admin()).andExpect(jsonPath("$.user.superAdmin").value(true));
    }

    @Test
    void aUserCanChangeTheirPasswordAfterTypingTheCurrentOne() throws Exception {
        Account me = newUser();
        postJson("/api/me/password", Map.of("currentPassword", "wrong1", "newPassword", "better1"), me.session())
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("WRONG_PASSWORD"));
        postJson("/api/me/password", Map.of("currentPassword", "secret1", "newPassword", "abc"), me.session())
                .andExpect(jsonPath("$.code").value("WEAK_PASSWORD"));
        postJson("/api/me/password", Map.of("currentPassword", "secret1", "newPassword", "better1"), me.session())
                .andExpect(status().isOk()).andExpect(jsonPath("$.ok").value(true));

        postJson("/api/login", Map.of("email", me.email(), "password", "secret1"), null).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        login(me.email(), "better1"); // the new password works
    }

    // ---- deleting a user -----------------------------------------------------------------------------------

    @Test
    void theSuperAdminCanDeleteAUserAndTheirTagsBecomeFreeAgain() throws Exception {
        Account gone = newUser();
        Account next = newUser();
        String code = newUnassignedTag();
        Map<String, Object> item = Map.of("name", "Old keys", "category", "Keys");
        postJson("/api/tags/activate", Map.of("code", code, "item", item), gone.session()).andExpect(status().isOk());
        postJson("/api/chats/" + code + "/messages", Map.of("from", "finder", "finderId", "finder-delete-1", "name", "A", "text", "Found them"), null)
                .andExpect(status().isCreated());

        postJson("/api/admin/team/" + gone.id() + "/delete", Map.of(), null).andExpect(status().isUnauthorized());
        postJson("/api/admin/team/" + gone.id() + "/delete", Map.of(), next.session()).andExpect(status().isForbidden());
        postJson("/api/admin/team/" + gone.id() + "/delete", Map.of(), admin()).andExpect(status().isOk())
                .andExpect(jsonPath("$.deleted").value(gone.id()));

        getJson("/api/me", gone.session()).andExpect(status().isUnauthorized()); // their login no longer works
        postJson("/api/login", Map.of("email", gone.email(), "password", "secret1"), null).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        JsonNode team = body(getJson("/api/admin/team", admin()));
        team.get("members").forEach(m -> assertNotEquals(gone.id(), m.get("id").asText()));

        // The tag is free again, without the old item or the old conversations, and someone else can claim it.
        getJson("/api/found/" + code, null).andExpect(jsonPath("$.tag.status").value("unassigned")).andExpect(jsonPath("$.tag.item").isEmpty());
        postJson("/api/tags/activate", Map.of("code", code, "item", Map.of("name", "New bag", "category", "Backpacks")), next.session())
                .andExpect(status().isOk());
        getJson("/api/chats/" + code + "?finderId=finder-delete-1", null).andExpect(jsonPath("$.messages").isEmpty());

        postJson("/api/admin/team/" + gone.id() + "/delete", Map.of(), admin()).andExpect(status().isNotFound());
        JsonNode superAdmin = body(getJson("/api/me", admin())).get("user");
        postJson("/api/admin/team/" + superAdmin.get("id").asText() + "/delete", Map.of(), admin())
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("CANT_CHANGE_SUPER_ADMIN"));
    }
}
