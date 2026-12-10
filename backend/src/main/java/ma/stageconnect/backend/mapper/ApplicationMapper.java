package ma.stageconnect.backend.mapper;

import org.springframework.stereotype.Component;

import ma.stageconnect.backend.dto.ApplicationHistoryResponse;
import ma.stageconnect.backend.dto.ApplicationResponse;
import ma.stageconnect.backend.entity.Application;
import ma.stageconnect.backend.entity.ApplicationHistory;
import ma.stageconnect.backend.entity.User;

@Component
public class ApplicationMapper {

    public ApplicationResponse toResponse(Application a) {
        User s = a.getStudent();
        return new ApplicationResponse(
                a.getId(),
                a.getOffer().getId(),
                a.getOffer().getTitle(),
                a.getOffer().getCompany().getName(),
                s.getId(),
                s.getFirstName() + " " + s.getLastName(),
                s.getEmail(),
                a.getStatus(),
                a.getCoverLetter(),
                a.getCvFile() != null,
                a.getAiScore(),
                a.getAiSummary(),
                a.getCreatedAt(),
                a.getUpdatedAt());
    }

    public ApplicationHistoryResponse toHistoryResponse(ApplicationHistory h) {
        User actor = h.getActor();
        return new ApplicationHistoryResponse(
                h.getId(),
                h.getFromStatus(),
                h.getToStatus(),
                actor == null ? "Système" : actor.getFirstName() + " " + actor.getLastName(),
                h.getDate(),
                h.getComment());
    }
}