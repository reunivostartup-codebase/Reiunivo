package com.reunivo.user.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * The user as the frontend sees it. role is "user" or "admin". isAdmin: true for admins, and the frontend shows the
 * Admin view (Print Studio) only when it is true. superAdmin: manages the other admins.
 * canGenerate: may generate QR codes (admins the super admin allows, and the super admin).
 */
public record UserView(
        String id,
        String name,
        String email,
        String mobile,
        String role,
        @JsonProperty("isAdmin") boolean isAdmin,
        boolean superAdmin,
        boolean canGenerate) {
}
