package ma.stageconnect.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CompanyRequest(
        @NotBlank(message = "Le nom est obligatoire")
        @Size(max = 100, message = "Le nom ne doit pas dépasser 100 caractères")
        String name,

        @Size(max = 100, message = "Le secteur ne doit pas dépasser 100 caractères")
        String sector,

        @Size(max = 100, message = "La ville ne doit pas dépasser 100 caractères")
        String city,

        @Size(max = 200, message = "Le site web ne doit pas dépasser 200 caractères")
        String website,

        @Size(max = 2000, message = "La description ne doit pas dépasser 2000 caractères")
        String description) {
}