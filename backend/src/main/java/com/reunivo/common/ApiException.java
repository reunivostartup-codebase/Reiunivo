package com.reunivo.common;

import org.springframework.http.HttpStatus;

/** Throw this anywhere. GlobalExceptionHandler turns it into { "code": "..." } with the right HTTP status. */
public class ApiException extends RuntimeException {

    private final ErrorCode code;
    private final HttpStatus status;

    public ApiException(ErrorCode code) {
        this(code, code.status());
    }

    public ApiException(ErrorCode code, HttpStatus status) {
        super(code.name(), null, false, false); // no stack trace: these are expected, not bugs
        this.code = code;
        this.status = status;
    }

    public ErrorCode code() {
        return code;
    }

    public HttpStatus status() {
        return status;
    }
}
