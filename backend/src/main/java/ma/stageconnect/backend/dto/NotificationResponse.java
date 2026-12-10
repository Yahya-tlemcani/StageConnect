package ma.stageconnect.backend.dto;

import java.time.LocalDateTime;

public record NotificationResponse(
        Long id,
        String message,
        boolean read,
        String link,
        LocalDateTime createdAt) {
}