package ma.stageconnect.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import ma.stageconnect.backend.entity.User;
import ma.stageconnect.backend.entity.Role;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    List<User> findByCompanyIdAndRoleAndEnabledTrue(Long companyId, Role role);
    
    long countByRole(Role role);
}