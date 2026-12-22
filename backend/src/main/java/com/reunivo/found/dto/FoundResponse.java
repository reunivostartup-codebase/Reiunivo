package com.reunivo.found.dto;

import com.reunivo.tag.entity.Tag;

/**
 * GET /api/found/{code}: { tag, visual, canCall }.
 * visual:  which approved illustration the finder page shows (keys, pouch, helmet, charger, power_bank, bottle or tag).
 *          Always one of ItemVisuals.KEYS, never built from what an owner typed.
 * canCall: masked calling is set up and the owner has a mobile number to connect to.
 */
public record FoundResponse(Tag tag, String visual, boolean canCall) {
}
