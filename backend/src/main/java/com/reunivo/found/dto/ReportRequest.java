package com.reunivo.found.dto;

/**
 * "Report Found" from the finder page. finderId is the finder's private browser id (their chat thread).
 * Either lat + lng (from the browser, after the finder tapped the button and allowed location; accuracy in metres
 * is optional) or a typed place when location was refused or unavailable. name is the finder's optional first name.
 */
public record ReportRequest(String finderId, String name, Double lat, Double lng, Double accuracy, String place) {
}
