package com.reunivo.chat.dto;

import com.reunivo.chat.entity.ChatMessage;
import java.util.List;

/** { messages } */
public record MessagesResponse(List<ChatMessage> messages) {
}
