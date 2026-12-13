package com.reunivo.auth.dto;

/** Changing the password: the current one (checked) and the new one. */
public record PasswordRequest(String currentPassword, String newPassword) {
}
