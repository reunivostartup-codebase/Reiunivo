package com.reunivo.auth.dto;

import com.reunivo.user.dto.UserView;

/** { user }: the account as the browser may see it (never the password hash). */
public record UserResponse(UserView user) {
}
