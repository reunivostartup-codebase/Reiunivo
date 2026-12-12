package com.reunivo.location.repository;

import com.reunivo.common.util.Db;
import com.reunivo.location.entity.LocationRecord;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

/** Reads and writes the "finder_locations" table. */
@Repository
public class LocationRepository {

    private static final RowMapper<LocationRecord> TO_LOCATION = (row, rowNumber) -> new LocationRecord(
            row.getString("id"),
            row.getString("tag_code"),
            row.getDouble("lat"),
            row.getDouble("lng"),
            Db.instant(row, "created_at"));

    private final JdbcTemplate jdbc;

    public LocationRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Saves one approximate position. */
    public void insert(LocationRecord location) {
        jdbc.update(
                "INSERT INTO finder_locations (id, tag_code, lat, lng, created_at) VALUES (?, ?, ?, ?, ?)",
                location.id(), location.code(), location.lat(), location.lng(), Db.time(location.at()));
    }

    /** How many positions are stored. Used by tests. */
    public long count() {
        Long total = jdbc.queryForObject("SELECT COUNT(*) FROM finder_locations", Long.class);
        return total == null ? 0 : total;
    }

    /** The newest locations first, at most "limit". Used by tests. */
    public List<LocationRecord> findLatest(int limit) {
        return jdbc.query(
                "SELECT id, tag_code, lat, lng, created_at FROM finder_locations ORDER BY created_at DESC LIMIT ?",
                TO_LOCATION, limit);
    }
}
