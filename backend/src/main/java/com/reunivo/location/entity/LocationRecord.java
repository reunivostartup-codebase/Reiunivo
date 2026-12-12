package com.reunivo.location.entity;

import java.time.Instant;

/** A finder's approximate position. code is the tag they were looking at, or null on the lookup page. */
public record LocationRecord(String id, String code, double lat, double lng, Instant at) {
}
