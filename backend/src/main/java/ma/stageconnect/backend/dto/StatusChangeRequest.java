package ma.stageconnect.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import ma.stageconnect.backend.entity.ApplicationStatus;

public record StatusChangeRequest(
        @NotNull(message = "Le nouveau statut est obligatoire")
        ApplicationStatus status,

        @Size(max = 1000, message = "Le commentaire ne doit pas dépasser 1000 caractères")
        String comment) {
}