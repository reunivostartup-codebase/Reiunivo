package com.reunivo.auth.dto;

/** The person's own details on the Profile page. All three are required. */
public record ProfileRequest(String name, String email, String mobile) {
}
