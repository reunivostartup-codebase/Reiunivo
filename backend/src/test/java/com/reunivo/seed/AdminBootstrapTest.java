package com.reunivo.seed;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.reunivo.user.entity.Role;
import com.reunivo.user.entity.User;
import com.reunivo.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** The first admin is created from settings, can log in, and is never created twice. */
@SpringBootTest(properties = {
        "rv.admin.name=First Admin",
        "rv.admin.email=Boot.Admin@Example.com",
        "rv.admin.mobile=9000000123",
        "rv.admin.password=a-strong-password"
})
@ActiveProfiles("local")
@AutoConfigureMockMvc
class AdminBootstrapTest {

    @Autowired
    UserRepository users;

    @Autowired
    PasswordEncoder encoder;

    @Autowired
    MockMvc mvc;

    @Autowired
    AdminBootstrap bootstrap;

    @Test
    void theAdminIsCreatedWithAHashedPasswordAndCanLogIn() throws Exception {
        User admin = users.findByEmail("boot.admin@example.com").orElseThrow(); // the email is stored in lower-case
        assertEquals(Role.ADMIN, admin.role());
        assertEquals("First Admin", admin.name());
        assertTrue(encoder.matches("a-strong-password", admin.passwordHash()));
        assertTrue(!admin.passwordHash().contains("a-strong-password"));

        mvc.perform(post("/api/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"boot.admin@example.com\",\"password\":\"a-strong-password\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("admin"));
    }

    @Test
    void runningItAgainDoesNotCreateAnotherAccount() throws Exception {
        long before = users.count();
        bootstrap.run(null);
        bootstrap.run(null);
        assertEquals(before, users.count());
    }
}
