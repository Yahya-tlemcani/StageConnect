package ma.stageconnect.backend.dto;

import java.time.LocalDateTime;

import ma.stageconnect.backend.entity.ApplicationStatus;

public record ApplicationResponse(
        Long id,
        Long offerId,
        String offerTitle,
        String companyName,
        Long studentId,
        String studentName,
        String studentEmail,
        ApplicationStatus status,
        String coverLetter,
        boolean hasCv,
        Integer aiScore,
        String aiSummary,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}