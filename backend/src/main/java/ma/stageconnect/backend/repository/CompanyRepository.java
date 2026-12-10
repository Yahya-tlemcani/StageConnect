package ma.stageconnect.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import ma.stageconnect.backend.entity.Company;
import java.util.Optional;

public interface CompanyRepository extends JpaRepository<Company, Long> {
    boolean existsByName(String name);
    Optional<Company> findByName(String name);
}