package com.reunivo.tag.dto;

/** assign=false clears the assignment. With assign=true, item and context (admin_test or end_user) are required. */
public record AssignRequest(boolean assign, String item, String context) {
}
