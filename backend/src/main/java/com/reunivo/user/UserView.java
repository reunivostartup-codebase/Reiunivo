package com.reunivo.user;

/** The user as the frontend sees it. role is "user" or "admin". */
public record UserView(String id, String name, String email, String mobile, String role) {
}
