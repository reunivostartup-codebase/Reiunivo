package com.reunivo.common.endpoint;

import com.reunivo.common.exception.ApiException;
import com.reunivo.common.exception.ErrorCode;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** One place that decides what an error looks like on the wire: always { "code": "..." }, never a stack trace. */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    /** Expected failures thrown by our own code: { "code": "..." } with the code's status. */
    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, String>> api(ApiException e) {
        return body(e.status(), e.code());
    }

    /** Broken JSON, wrong types, missing parameters, or a request body over the size limit (see WebConfig). */
    @ExceptionHandler({
        HttpMessageNotReadableException.class,
        MethodArgumentTypeMismatchException.class,
        MissingServletRequestParameterException.class,
        HttpMediaTypeNotSupportedException.class
    })
    public ResponseEntity<Map<String, String>> badRequest(Exception e) {
        return body(HttpStatus.BAD_REQUEST, ErrorCode.INVALID_REQUEST);
    }

    /** For example GET on a POST-only path. */
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<Map<String, String>> wrongMethod(Exception e) {
        return body(HttpStatus.METHOD_NOT_ALLOWED, ErrorCode.INVALID_REQUEST);
    }

    /** A path no controller serves. */
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<Map<String, String>> unknownPath(Exception e) {
        return body(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }

    /** Anything unexpected: logged with a short reference the user also sees, so a report can be matched to the log line. */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> unexpected(Exception e) {
        String ref = UUID.randomUUID().toString().substring(0, 8);
        log.error("Unexpected error ref={}", ref, e);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("code", ErrorCode.GENERIC_ERROR.name(), "ref", ref));
    }

    private static ResponseEntity<Map<String, String>> body(HttpStatus status, ErrorCode code) {
        return ResponseEntity.status(status).body(Map.of("code", code.name()));
    }
}
