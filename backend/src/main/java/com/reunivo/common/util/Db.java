package com.reunivo.common.util;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;

/** Two tiny helpers for moving times between Java (Instant) and the database (timestamp with time zone). */
public final class Db {

    private Db() {
    }

    /** Java to database. Use this for every time you pass to an SQL statement. */
    public static OffsetDateTime time(Instant instant) {
        return instant == null ? null : instant.atOffset(ZoneOffset.UTC);
    }

    /** Database to Java. Reads a time column from a result row. */
    public static Instant instant(ResultSet row, String column) throws SQLException {
        OffsetDateTime value = row.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }
}
