package com.reunivo.common.util;

import java.util.regex.Pattern;

/** The same rules as frontend/src/utils/validators.js and qr.js. The server never trusts the browser's checks. */
public final class Validators {

    private Validators() {
    }

    /** name@domain.tld with a dot in the domain and a 2+ letter ending. */
    private static final Pattern EMAIL =
            Pattern.compile("^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}$");

    /** Digits only, exactly 10. */
    private static final Pattern MOBILE = Pattern.compile("^\\d{10}$");

    /** "RV-" plus 9 digits, e.g. RV-000000001. */
    private static final Pattern TAG_CODE = Pattern.compile("^RV-\\d{9}$");

    /** The random id a finder's browser keeps (a UUID, or a short fallback). */
    private static final Pattern FINDER_ID = Pattern.compile("^[A-Za-z0-9-]{8,64}$");

    /** A valid email address (see EMAIL). */
    public static boolean isEmail(String value) {
        return value != null && EMAIL.matcher(value.trim()).matches();
    }

    /** A 10-digit mobile number. */
    public static boolean isMobile(String value) {
        return value != null && MOBILE.matcher(value.trim()).matches();
    }

    /** A record code such as RV-000000001. */
    public static boolean isTagCode(String value) {
        return value != null && TAG_CODE.matcher(value).matches();
    }

    /** A finder's private browser id (letters, digits and dashes, 8 to 64 long). */
    public static boolean isFinderId(String value) {
        return value != null && FINDER_ID.matcher(value).matches();
    }

    /** Turns control characters (including new lines) into spaces and trims. Never returns null. */
    public static String clean(String value) {
        return value == null ? "" : value.replaceAll("[\\u0000-\\u001f\\u007f]", " ").trim();
    }

    /** Cuts the text to at most max characters. value must not be null (pass it through clean first). */
    public static String truncate(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max);
    }
}
