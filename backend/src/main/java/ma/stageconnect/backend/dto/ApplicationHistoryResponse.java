package ma.stageconnect.backend.dto;

import java.time.LocalDateTime;

import ma.stageconnect.backend.entity.ApplicationStatus;

public record ApplicationHistoryResponse(
        Long id,
        ApplicationStatus fromStatus,
        ApplicationStatus toStatus,
        String actorName,
        LocalDateTime date,
        String comment) {
}