package com.reunivo.found.serviceimpl;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Optional;
import org.junit.jupiter.api.Test;

class FoundRulesTest {

    @Test
    void everyCategoryGetsAnApprovedIllustration() {
        assertEquals("keys", ItemVisuals.forCategory("Keys"));
        assertEquals("pouch", ItemVisuals.forCategory("Travel pouches"));
        assertEquals("pouch", ItemVisuals.forCategory("Stationery Pouch"));
        assertEquals("helmet", ItemVisuals.forCategory("Helmets"));
        assertEquals("charger", ItemVisuals.forCategory("Chargers and adapters"));
        assertEquals("power_bank", ItemVisuals.forCategory("Power banks"));
        assertEquals("bottle", ItemVisuals.forCategory("Water bottles"));
        assertEquals("keys", ItemVisuals.forCategory("  car KEYS "));
        assertEquals("tag", ItemVisuals.forCategory("Backpacks"));
        assertEquals("tag", ItemVisuals.forCategory(null));
        assertEquals("tag", ItemVisuals.forCategory("../../etc/passwd"));
        for (String category : new String[] {"Keys", "x", "", "Power banks", "Helmet"}) {
            assertTrue(ItemVisuals.KEYS.contains(ItemVisuals.forCategory(category)));
        }
    }

    @Test
    void acceptsIndianMobilesInTheUsualWritings() {
        assertEquals(Optional.of("9876543210"), FoundServiceImpl.indianMobile("9876543210"));
        assertEquals(Optional.of("9876543210"), FoundServiceImpl.indianMobile("+91 98765-43210"));
        assertEquals(Optional.of("9876543210"), FoundServiceImpl.indianMobile("098765 43210"));
        assertEquals(Optional.of("9876543210"), FoundServiceImpl.indianMobile("(91) 98765.43210"));
        assertEquals(Optional.empty(), FoundServiceImpl.indianMobile("1234567890")); // Indian mobiles start 6-9
        assertEquals(Optional.empty(), FoundServiceImpl.indianMobile("98765"));
        assertEquals(Optional.empty(), FoundServiceImpl.indianMobile("98765abcde"));
        assertEquals(Optional.empty(), FoundServiceImpl.indianMobile(null));
    }
}
