package com.reunivo.location.dto;

/** code is the tag being viewed, or null on the lookup page. */
public record LocationRequest(String code, Double lat, Double lng) {
}
