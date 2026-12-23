# Backend change: old printed QRs go through the short link

## Why

QRs printed before short links hold `<site>/?qrId=RV-000000001`. New QRs hold `<site>/s/K7M2QXP`.
The frontend now sends an old QR through the tag's short link too, so both kinds behave the same and anything
later added to `/s/…` also applies to tags already printed. Nothing printed has to change.

To do that, the frontend needs the short code for a tag code. The public tag view (`Tag.publicView`) removes
`shortCode`, so there is no way to get it today. This adds one public endpoint.

## Until this is deployed

Nothing breaks. `frontend/src/routes/QrRedirect.js` calls the endpoint and, on any error (including 404 because the
endpoint doesn't exist yet), opens `/scanFoundQr/RV-…` directly, as it does today.

## Endpoint

`GET /api/qr/{code}` -> `200 { "shortCode": "K7M2QXP" }`

- No login (it's opened by anyone scanning a tag).
- `code` is the full tag code, e.g. `RV-000000001`.
- `404 TAG_NOT_FOUND` when the code isn't a valid tag code, the tag doesn't exist, or it has no short code.
- Rate limit it like `/api/found/{code}`: tag codes are sequential, so without a limit someone could list every
  code -> short code pair. Use its own counter, e.g. `"qr:" + address`, with `props.rateLimit().publicRequests()`
  per minute.

## Suggested code

`TagRepository`:

```java
public Optional<String> shortCodeFor(String code) {
    return jdbc.queryForList("SELECT short_code FROM tags WHERE code = ? AND short_code IS NOT NULL", String.class, code)
            .stream().findFirst();
}
```

`TagService` / `TagServiceImpl`:

```java
public String shortCodeFor(String code) {
    String value = code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
    if (!value.matches("^RV-\\d{9}$")) {
        throw new ApiException(ErrorCode.TAG_NOT_FOUND);
    }
    return tags.shortCodeFor(value).orElseThrow(() -> new ApiException(ErrorCode.TAG_NOT_FOUND));
}
```

`FoundController`:

```java
/** GET /api/qr/{code} -> { shortCode }: lets a QR printed before short links (/?qrId=RV-…) open the short link. */
@GetMapping("/api/qr/{code}")
public Map<String, String> shortCodeFor(@PathVariable String code, HttpServletRequest request) {
    limiter.check("qr:" + request.getRemoteAddr(), props.rateLimit().publicRequests(), Duration.ofMinutes(1));
    return Map.of("shortCode", tags.shortCodeFor(code));
}
```

Every existing tag already has a short code: `ShortCodes.run` fills in missing ones at start-up.

## Test to add (ApiFlowTest)

- `GET /api/qr/RV-000000001` -> 200 with a 7-character `shortCode`, and `GET /api/s/{that}` -> `{ code: "RV-000000001" }`.
- `GET /api/qr/RV-999999999` -> 404 `TAG_NOT_FOUND`; `GET /api/qr/abc` -> 404.
