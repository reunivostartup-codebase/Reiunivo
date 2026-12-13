package com.reunivo.admin.service;

import com.reunivo.admin.dto.Change;
import com.reunivo.admin.dto.Member;
import com.reunivo.admin.dto.Team;

/**
 * The super admin's Team page: everyone with an account, who is an admin, who may generate QR codes,
 * and how many codes each admin has generated (per batch). Only the super admin may call this.
 */
public interface TeamService {

    /** Everyone with an account, admins first, with their batch counts. */
    Team team();

    /**
     * Make someone an admin or a user again, and/or switch their QR generation on or off. The super admin can't be changed.
     * Saved together or not at all.
     */
    Member change(String userId, Change change);

    /**
     * Deletes an account for good. Its tags become free to claim again, and its scans, chats and alert subscriptions go.
     * The super admin's own account can't be deleted. All of it or nothing.
     */
    void delete(String userId);
}
