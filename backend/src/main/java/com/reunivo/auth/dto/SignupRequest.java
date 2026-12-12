package com.reunivo.auth.dto;

/** Everything a new account needs. All four are required. */
public record SignupRequest(String name, String email, String mobile, String password) {
}
