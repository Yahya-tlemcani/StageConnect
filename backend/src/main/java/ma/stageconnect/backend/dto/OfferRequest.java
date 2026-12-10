package ma.stageconnect.backend.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import ma.stageconnect.backend.entity.OfferType;

public record OfferRequest(
        @NotBlank(message = "Le titre est obligatoire")
        @Size(max = 150, message = "Le titre ne doit pas dépasser 150 caractères")
        String title,

        @NotBlank(message = "La description est obligatoire")
        @Size(max = 4000, message = "La description ne doit pas dépasser 4000 caractères")
        String description,

        @NotBlank(message = "La ville est obligatoire")
        String city,

        @NotNull(message = "Le type d'offre est obligatoire")
        OfferType type,

        @Min(value = 1, message = "La durée minimale est de 1 mois")
        @Max(value = 24, message = "La durée maximale est de 24 mois")
        int durationMonths,

        @Size(max = 1000, message = "Les compétences ne doivent pas dépasser 1000 caractères")
        String requiredSkills,

        @Min(value = 1, message = "Il faut au moins 1 place")
        int positions,

        @NotNull(message = "La date limite est obligatoire")
        @FutureOrPresent(message = "La date limite ne peut pas être dans le passé")
        LocalDate deadline,

        Long companyId) {
}