package ma.stageconnect.backend.mapper;

import org.springframework.stereotype.Component;

import ma.stageconnect.backend.dto.UserResponse;
import ma.stageconnect.backend.entity.Company;
import ma.stageconnect.backend.entity.User;

@Component
public class UserMapper {

    // Le mot de passe n'apparaît jamais dans une réponse
    public UserResponse toResponse(User u) {
        Company c = u.getCompany();
        return new UserResponse(u.getId(), u.getEmail(), u.getFirstName(), u.getLastName(),
                u.getRole(), u.isEnabled(),
                c == null ? null : c.getId(),
                c == null ? null : c.getName(),
                u.getSchool(), u.getFieldOfStudy(), u.getCreatedAt());
    }
}