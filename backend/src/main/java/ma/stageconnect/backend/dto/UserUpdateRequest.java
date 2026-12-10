package ma.stageconnect.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import ma.stageconnect.backend.entity.Role;

public record UserUpdateRequest(
        @NotBlank(message = "Le prénom est obligatoire") String firstName,
        @NotBlank(message = "Le nom est obligatoire") String lastName,
        @NotNull(message = "Le rôle est obligatoire") Role role,
        Long companyId,
        String school,
        String fieldOfStudy) {
}