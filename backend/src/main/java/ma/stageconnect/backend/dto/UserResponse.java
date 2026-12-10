package ma.stageconnect.backend.dto;

import java.time.LocalDateTime;

import ma.stageconnect.backend.entity.Role;

public record UserResponse(
        Long id,
        String email,
        String firstName,
        String lastName,
        Role role,
        boolean enabled,
        Long companyId,
        String companyName,
        String school,
        String fieldOfStudy,
        LocalDateTime createdAt) {
}