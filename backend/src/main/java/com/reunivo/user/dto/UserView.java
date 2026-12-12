package com.reunivo.user.dto;

/**
 * The user as the frontend sees it. role is "user" or "admin". superAdmin: manages the other admins.
 * canGenerate: may generate QR codes (admins the super admin allows, and the super admin).
 */
public record UserView(String id, String name, String email, String mobile, String role, boolean superAdmin, boolean canGenerate) {
}
