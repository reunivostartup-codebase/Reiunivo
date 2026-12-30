# Backend change: custom product size

Frontend (Products tab) now lets admins enter a custom width/height for stickers and keychains,
encoded as a size key like `sticker-square-custom-40x60` or `keychain-custom-50x50`
(see `frontend/src/constants/products.js` — `sizeKey`/`parseSize`/`faceGeometry`).

To let batches with a custom size actually save, the backend's size-key validation regex was
extended to match:

`backend/src/main/java/com/reunivo/tag/serviceimpl/TagServiceImpl.java` — the `SIZE` pattern now
also accepts `custom-\d{2,3}x\d{2,3}` after the shape/product segment, matching the frontend's
`MIN_CUSTOM_MM`/`MAX_CUSTOM_MM` bounds (20–400mm, so 2–3 digit integers).

No schema/migration change was needed — the size is still stored as a plain string key on the tag,
same as the fixed cm sizes.
