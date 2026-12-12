package com.reunivo.chat.service;

import com.reunivo.chat.dto.SendInput;
import com.reunivo.chat.entity.ChatMessage;
import com.reunivo.user.entity.User;
import java.util.List;
import java.util.Optional;

/**
 * The rules for finder-owner chat:
 *  - a finder reads and writes only their own conversation
 *  - only the owner of the tag can read every conversation or reply
 *  - the server decides the message id, the time and who sent it
 *  - messages are cleaned, limited in length, and rate limited
 */
public interface ChatService {

    /** With a finderId: that finder's own conversation. Without one: all conversations, for the tag's owner. */
    List<ChatMessage> list(String code, String finderId, Optional<User> user);

    /** Every conversation across the logged-in owner's tags (401 when nobody is logged in). */
    List<ChatMessage> inbox(Optional<User> user);

    /** Saves a message and returns it the way the sender should see it. */
    ChatMessage send(String code, SendInput input, Optional<User> user);
}
