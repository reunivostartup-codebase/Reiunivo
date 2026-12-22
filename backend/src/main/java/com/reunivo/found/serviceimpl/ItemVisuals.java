package com.reunivo.found.serviceimpl;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Item category -> the illustration the finder page shows after a scan. A fixed list: the key sent to the browser is
 * always one of KEYS, so an owner's typed text can never choose an asset path.
 */
public final class ItemVisuals {

    /** Every key the frontend has an illustration for. "tag" is the neutral Reunivo tag. */
    public static final Set<String> KEYS = Set.of("keys", "pouch", "helmet", "charger", "power_bank", "bottle", "tag");

    /** Exact category names (from the activation list, lower case), including older names. */
    private static final Map<String, String> BY_CATEGORY = Map.ofEntries(
            Map.entry("keys", "keys"),
            Map.entry("home keys", "keys"),
            Map.entry("travel pouches", "pouch"),
            Map.entry("stationery pouch", "pouch"),
            Map.entry("pouch", "pouch"),
            Map.entry("helmets", "helmet"),
            Map.entry("helmet", "helmet"),
            Map.entry("chargers and adapters", "charger"),
            Map.entry("charger", "charger"),
            Map.entry("power banks", "power_bank"),
            Map.entry("power bank", "power_bank"),
            Map.entry("water bottles", "bottle"),
            Map.entry("bottle", "bottle"));

    /** For category names not in the list, a word inside it decides (checked in this order). */
    private static final List<Map.Entry<String, String>> BY_WORD = List.of(
            Map.entry("power bank", "power_bank"),
            Map.entry("powerbank", "power_bank"),
            Map.entry("charger", "charger"),
            Map.entry("adapter", "charger"),
            Map.entry("helmet", "helmet"),
            Map.entry("bottle", "bottle"),
            Map.entry("pouch", "pouch"),
            Map.entry("key", "keys"));

    private ItemVisuals() {
    }

    /** The illustration key for a category. Unknown, empty or missing categories get the neutral "tag". */
    public static String forCategory(String category) {
        if (category == null || category.isBlank()) {
            return "tag";
        }
        String name = category.trim().toLowerCase(Locale.ROOT);
        String exact = BY_CATEGORY.get(name);
        if (exact != null) {
            return exact;
        }
        for (Map.Entry<String, String> word : BY_WORD) {
            if (name.contains(word.getKey())) {
                return word.getValue();
            }
        }
        return "tag";
    }
}
