package com.reunivo.tag.serviceimpl;

import com.reunivo.tag.repository.TagRepository;
import java.security.SecureRandom;
import java.util.regex.Pattern;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/**
 * The 7-character code printed as RV-XXXXXXX (10 characters) under every QR.
 * The alphabet leaves out 0, 1, I, L and O so a printed code can't be misread.
 * Tags made before short codes existed get one when the app starts.
 */
@Component
@Order(5) // after DemoDataSeeder, so demo tags get codes too
public class ShortCodes implements ApplicationRunner {

    public static final String ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    public static final int LENGTH = 7;
    private static final Pattern VALID = Pattern.compile("^[" + ALPHABET + "]{" + LENGTH + "}$");
    private static final SecureRandom RANDOM = new SecureRandom();

    private final TagRepository tags;

    public ShortCodes(TagRepository tags) {
        this.tags = tags;
    }

    /** Seven characters from ALPHABET, upper case, without the RV- prefix. */
    public static boolean isValid(String value) {
        return value != null && VALID.matcher(value).matches();
    }

    /** A code no other tag uses yet. */
    public String next() {
        while (true) {
            StringBuilder code = new StringBuilder(LENGTH);
            for (int i = 0; i < LENGTH; i++) {
                code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
            }
            if (!tags.shortCodeExists(code.toString())) {
                return code.toString();
            }
        }
    }

    /** At start-up: gives every tag that has no short code yet one. */
    @Override
    public void run(ApplicationArguments args) {
        for (String code : tags.codesWithoutShortCode()) {
            tags.setShortCode(code, next());
        }
    }
}
