package com.reunivo.common.exception;

import org.springframework.http.HttpStatus;

/**
 * Every error the API can answer with. The response body is { "code": "<NAME>" }.
 * The frontend turns each code into a message (frontend/src/constants/error.json), so the names here
 * must match that file. No wording lives in the backend.
 */
public enum ErrorCode {
    GENERIC_ERROR(HttpStatus.INTERNAL_SERVER_ERROR),
    INVALID_REQUEST(HttpStatus.BAD_REQUEST),
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED),
    FORBIDDEN(HttpStatus.FORBIDDEN),
    NOT_FOUND(HttpStatus.NOT_FOUND),
    TOO_MANY_REQUESTS(HttpStatus.TOO_MANY_REQUESTS),
    /** An admin whose QR generation access the super admin has switched off. */
    GENERATE_NOT_ALLOWED(HttpStatus.FORBIDDEN),
    /** The super admin's own account can't be demoted or locked out. */
    CANT_CHANGE_SUPER_ADMIN(HttpStatus.BAD_REQUEST),

    /** Wrong email/mobile or wrong password. One answer for both, so nobody can test which emails are registered. */
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED),
    INVALID_PASSWORD(HttpStatus.UNAUTHORIZED),
    INVALID_USERNAME(HttpStatus.BAD_REQUEST),
    INVALID_NAME(HttpStatus.BAD_REQUEST),
    INVALID_EMAIL(HttpStatus.BAD_REQUEST),
    INVALID_MOBILE(HttpStatus.BAD_REQUEST),
    WEAK_PASSWORD(HttpStatus.BAD_REQUEST),
    PASSWORD_TOO_LONG(HttpStatus.BAD_REQUEST),
    /** Changing the password: the current password typed is not right. 400, not 401: the person is still logged in. */
    WRONG_PASSWORD(HttpStatus.BAD_REQUEST),
    EMAIL_EXISTS(HttpStatus.CONFLICT),
    MOBILE_EXISTS(HttpStatus.CONFLICT),

    TAG_NOT_FOUND(HttpStatus.NOT_FOUND),
    TAG_NOT_ACTIVE(HttpStatus.CONFLICT),
    TAG_INACTIVE(HttpStatus.CONFLICT),
    INVALID_ASSIGN_CONTEXT(HttpStatus.BAD_REQUEST),
    TAG_ALREADY_LINKED(HttpStatus.CONFLICT),
    /** Generated but not activated by an admin yet. */
    INVALID_ITEM_NAME(HttpStatus.BAD_REQUEST),

    MESSAGE_EMPTY(HttpStatus.BAD_REQUEST),
    MESSAGE_TOO_LONG(HttpStatus.BAD_REQUEST),
    INVALID_FINDER(HttpStatus.BAD_REQUEST),
    INVALID_SENDER(HttpStatus.BAD_REQUEST),
    UNKNOWN_THREAD(HttpStatus.BAD_REQUEST),

    INVALID_LOCATION(HttpStatus.BAD_REQUEST),

    /** Masked calling isn't set up on this server, or the owner has no mobile number to connect to. */
    CALLING_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE),
    /** The calling provider refused or failed to start the call. */
    CALL_FAILED(HttpStatus.BAD_GATEWAY);

    private final HttpStatus status;

    ErrorCode(HttpStatus status) {
        this.status = status;
    }

    /** The HTTP status sent with this code. */
    public HttpStatus status() {
        return status;
    }
}
