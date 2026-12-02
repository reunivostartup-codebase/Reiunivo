package com.reunivo.seed;

import com.reunivo.config.AppProperties;
import com.reunivo.tag.Tag;
import com.reunivo.tag.TagEvent;
import com.reunivo.tag.TagItem;
import com.reunivo.tag.TagRepository;
import com.reunivo.user.Role;
import com.reunivo.user.User;
import com.reunivo.user.UserRepository;
import java.time.Instant;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Fills an empty database with demo data so you can try the app straight away. It runs at start-up only when
 * rv.seed-demo-data is true (the "local" profile does that), and only if there are no users yet,
 * so it never touches a database that already has data.
 *
 * Demo logins: priya@demo.com / demo123, rahul@demo.com / demo123, admin@reunivo.app / admin123
 */
@Component
@Order(1) // runs before AdminBootstrap
public class DemoDataSeeder implements ApplicationRunner {

    private final AppProperties props;
    private final UserRepository users;
    private final TagRepository tags;
    private final PasswordEncoder encoder;

    public DemoDataSeeder(AppProperties props, UserRepository users, TagRepository tags, PasswordEncoder encoder) {
        this.props = props;
        this.users = users;
        this.tags = tags;
        this.encoder = encoder;
    }

    @Override
    @Transactional // all or nothing: a half-filled demo database would be confusing
    public void run(ApplicationArguments args) {
        if (!props.seedDemoData() || users.count() > 0) {
            return;
        }

        users.insert(new User("u1", "Priya Sharma", "priya@demo.com", "9876543210", encoder.encode("demo123"), Role.USER));
        users.insert(new User("u2", "Rahul Verma", "rahul@demo.com", "9876500001", encoder.encode("demo123"), Role.USER));
        users.insert(new User("a1", "Reunivo Team", "admin@reunivo.app", "9876500002", encoder.encode("admin123"), Role.ADMIN));

        // Seven tag codes: RV-000000001 to RV-000000007 on a fresh database.
        List<String> codes = tags.reserveCodes(7);

        addActive(codes.get(0), "small", "u1", "2026-11-02T00:00:00Z", new TagItem("House keys", "Keys", "Reward for their return. Thank you!"));
        tags.addEvent(codes.get(0), new TagEvent("scan", Instant.parse("2026-11-18T19:42:00Z"), "Connaught Place, New Delhi", null, null));
        tags.addEvent(codes.get(0), new TagEvent("message", Instant.parse("2026-11-18T19:48:00Z"), "Connaught Place, New Delhi", "Ankit",
                "Found these near Gate 3 of the metro. Left them at the help desk."));

        addActive(codes.get(1), "large", "u1", "2026-11-05T00:00:00Z", new TagItem("Black travel backpack", "Bag", "Has my work laptop inside. Please message me."));

        addActive(codes.get(2), "small", "u1", "2026-11-11T00:00:00Z", new TagItem("Bruno (beagle)", "Pet", "Friendly! He is microchipped."));
        tags.addEvent(codes.get(2), new TagEvent("scan", Instant.parse("2026-11-21T08:15:00Z"), "Lodhi Garden, New Delhi", null, null));

        addActive(codes.get(3), "large", "u2", "2026-11-08T00:00:00Z", new TagItem("Grey suitcase", "Luggage", ""));

        addFree(codes.get(4), "small");
        addFree(codes.get(5), "small");
        addFree(codes.get(6), "large");
    }

    private void addActive(String code, String size, String ownerId, String activatedAt, TagItem item) {
        tags.insert(new Tag(code, size, Tag.ACTIVE, ownerId, "B-2026-01", Instant.parse(activatedAt), item, List.of()));
    }

    private void addFree(String code, String size) {
        tags.insert(new Tag(code, size, Tag.UNASSIGNED, null, "B-2026-02", null, null, List.of()));
    }
}
