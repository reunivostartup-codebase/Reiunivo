package com.reunivo.seed;

import com.reunivo.config.AppProperties;
import com.reunivo.tag.Tag;
import com.reunivo.tag.TagEvent;
import com.reunivo.tag.TagItem;
import com.reunivo.tag.TagRepository;
import com.reunivo.user.Role;
import com.reunivo.user.User;
import com.reunivo.user.UserRepository;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Loads the same demo accounts and tags the frontend mock uses, so the app is usable straight away.
 * Priya: priya@demo.com / demo123, Rahul: rahul@demo.com / demo123, admin: admin@reunivo.app / admin123.
 * Turn off with rv.seed-demo-data=false (do this when you connect a real database).
 */
@Component
@Profile("!db")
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
    public void run(ApplicationArguments args) {
        if (!props.seedDemoData()) {
            return;
        }
        users.save(new User("u1", "Priya Sharma", "priya@demo.com", "9876543210", encoder.encode("demo123"), Role.USER));
        users.save(new User("u2", "Rahul Verma", "rahul@demo.com", "9876500001", encoder.encode("demo123"), Role.USER));
        users.save(new User("a1", "Reunivo Team", "admin@reunivo.app", "9876500002", encoder.encode("admin123"), Role.ADMIN));

        tags.save(new Tag("RV-000000001", "small", Tag.ACTIVE, "u1", "B-2026-01", "2026-11-02",
                new TagItem("House keys", "Keys", "Reward for their return. Thank you!"),
                List.of(
                        new TagEvent("message", "2026-11-18T19:48:00", "Connaught Place, New Delhi", "Ankit",
                                "Found these near Gate 3 of the metro. Left them at the help desk."),
                        new TagEvent("scan", "2026-11-18T19:42:00", "Connaught Place, New Delhi", null, null))));
        tags.save(new Tag("RV-000000002", "large", Tag.ACTIVE, "u1", "B-2026-01", "2026-11-05",
                new TagItem("Black travel backpack", "Bag", "Has my work laptop inside. Please message me."), List.of()));
        tags.save(new Tag("RV-000000003", "small", Tag.ACTIVE, "u1", "B-2026-01", "2026-11-11",
                new TagItem("Bruno (beagle)", "Pet", "Friendly! He is microchipped."),
                List.of(new TagEvent("scan", "2026-11-21T08:15:00", "Lodhi Garden, New Delhi", null, null))));
        tags.save(new Tag("RV-000000004", "large", Tag.ACTIVE, "u2", "B-2026-01", "2026-11-08",
                new TagItem("Grey suitcase", "Luggage", ""), List.of()));
        tags.save(new Tag("RV-000000005", "small", Tag.UNASSIGNED, null, "B-2026-02", null, null, List.of()));
        tags.save(new Tag("RV-000000006", "small", Tag.UNASSIGNED, null, "B-2026-02", null, null, List.of()));
        tags.save(new Tag("RV-000000007", "large", Tag.UNASSIGNED, null, "B-2026-02", null, null, List.of()));
    }
}
