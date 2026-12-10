package ma.stageconnect.backend.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

import ma.stageconnect.backend.entity.OfferStatus;
import ma.stageconnect.backend.entity.OfferType;

public record OfferResponse(
        Long id,
        String title,
        String description,
        String city,
        OfferType type,
        int durationMonths,
        String requiredSkills,
        int positions,
        LocalDate deadline,
        OfferStatus status,
        Long companyId,
        String companyName,
        LocalDateTime createdAt) {
}