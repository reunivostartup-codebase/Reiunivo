package com.reunivo.common.exception;

import org.springframework.http.HttpStatus;

/** Throw this anywhere. GlobalExceptionHandler turns it into { "code": "..." } with the right HTTP status. */
public class ApiException extends RuntimeException {

    private final ErrorCode code;

    /** An expected failure: the request is refused with this code and the code's HTTP status. */
    public ApiException(ErrorCode code) {
        super(code.name(), null, false, false); // no stack trace: these are expected, not bugs
        this.code = code;
    }

    /** Which error the client gets, for example TAG_NOT_FOUND. */
    public ErrorCode code() {
        return code;
    }

    /** The HTTP status that goes with the code. */
    public HttpStatus status() {
        return code.status();
    }
}
