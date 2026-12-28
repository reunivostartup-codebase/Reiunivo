# Backend change: owner confirms the item was received

## Why

The landing-page workflow (v1.1) ends with an "Item Returned!" screen telling the finder the owner confirmed
receipt. Today that confirmation doesn't exist anywhere in the backend — the closest thing is the lost/found
toggle (`lostSince`), which is a different concept (owner says the item is lost vs. not lost, not "I got it back").

Until this is deployed, the frontend shows the "Item Returned!" screen as soon as the finder themself taps a
"Mark item as returned" link (`frontend/src/features/found/FoundTag.js`, `ItemReturned.js`) — a self-reported,
frontend-only stand-in. It should instead appear automatically for the finder once the owner confirms receipt,
which needs a few backend pieces.

## Endpoint

`POST /api/tags/{code}/received` -> `200 { "tag": Tag }`

- Owner-only: `auth.require(request)`, then verify `user.id().equals(tag.ownerId())` — same pattern as
  `POST /api/tags/{code}/lost` (`TagController.java:134-139`, `TagServiceImpl.setLost`, lines 134-151).
- `404/409` if the tag isn't active (`TAG_NOT_ACTIVE`), same guard `setLost` uses.
- No request body needed; the act of calling it is the confirmation.

## Suggested code

`TagController`:

```java
/** POST /api/tags/{code}/received { } -> { tag }: the owner confirms they got the item back. */
@PostMapping("/{code}/received")
public TagResponse received(@PathVariable String code, HttpServletRequest request) {
    User user = auth.require(request);
    return new TagResponse(tags.setReceived(code, user));
}
```

`TagServiceImpl` (mirrors `setLost`):

```java
public Tag setReceived(String code, User user) {
    Tag tag = get(code);
    if (!tag.isActive()) throw new ApiException(ErrorCode.TAG_NOT_ACTIVE);
    if (!user.id().equals(tag.ownerId())) throw new ApiException(ErrorCode.FORBIDDEN);
    tags.setReceived(code, user.id(), Instant.now());
    tags.addEvent(code, new EventInput("received", null, "Owner", "Owner confirmed the item was returned."));
    return get(code);
}
```

## Data model

Add a field to `Tag` (`backend/src/main/java/com/reunivo/tag/entity/Tag.java`) the same way `lostSince` was
added: a nullable `receivedAt` (Instant) threaded through the record constructor, `withEvents`, `summary()` and
`publicView()`. It should clear automatically (set back to `null`) the next time the finder reports the item
found again (`FoundServiceImpl.reportFound`), so a tag can go through the loop more than once.

## Telling the finder

The finder's page polls/streams chat for the tag code (`frontend/src/chat/useChat.js`,
`frontend/src/chat/chatClient.js`). The simplest way to notify them without a new transport is a chat system
message:

- `ChatMessage.from` today only supports `"finder"` or `"owner"` (`ChatServiceImpl.java`, `sendAsFinder`/`sendAsOwner`,
  lines 89-109). Add a third kind, `"system"`, built without a `finderId`/rate check, with fixed text like
  "The owner confirmed they received the item." `setReceived` above should call it after setting `receivedAt`.
- On the frontend, `FinderChatPage` (`frontend/src/features/found/FoundTag.js`) should watch the chat/tag stream
  for that system message (or re-poll tag status) and set `returned = true` automatically instead of relying on
  the manual "Mark item as returned" link, which can then be removed.

## Test to add (ApiFlowTest)

- `POST /api/tags/{code}/received` by the owner -> `200`, `tag.receivedAt` set, a `"system"` chat message appears
  in `GET /api/found/{code}` messages.
- Same call by a non-owner -> `403 FORBIDDEN`.
- Same call on an inactive tag -> `409 TAG_NOT_ACTIVE`.
- Finder reports found again after `received` -> `receivedAt` clears.
