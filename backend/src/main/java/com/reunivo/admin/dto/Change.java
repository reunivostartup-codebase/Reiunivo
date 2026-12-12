package com.reunivo.admin.dto;

/** Both optional: role "admin" | "user", canGenerate true | false. */
public record Change(String role, Boolean canGenerate) {
}
