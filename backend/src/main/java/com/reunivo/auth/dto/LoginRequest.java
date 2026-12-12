package com.reunivo.auth.dto;

/** Send either email or mobile, plus password. */
public record LoginRequest(String email, String mobile, String password) {
}
