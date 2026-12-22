package com.reunivo.found.dto;

/** "Call (Masked)": the finder's own mobile number, which the provider rings first. It is never stored or shown. */
public record CallRequest(String finderId, String phone) {
}
