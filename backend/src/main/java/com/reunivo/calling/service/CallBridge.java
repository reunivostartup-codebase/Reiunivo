package com.reunivo.calling.service;

/**
 * Connects a finder and an owner by phone without either seeing the other's number. The provider rings the first
 * number, and when it is answered rings the second and joins the two. Both see only the provider's virtual number.
 * Which provider is used comes from rv.calling.provider (see CallingConfig).
 */
public interface CallBridge {

    /** False when calling is switched off: the finder page then hides or disables the Call button. */
    boolean enabled();

    /**
     * Starts a bridged call: rings "first" (the finder), then "second" (the owner). Both are in +91XXXXXXXXXX form.
     * Throws ApiException CALL_FAILED when the provider refuses, CALLING_UNAVAILABLE when switched off.
     */
    void connect(String first, String second);
}
