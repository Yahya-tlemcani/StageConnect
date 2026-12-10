package ma.stageconnect.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import ma.stageconnect.backend.entity.ApplicationHistory;

public interface ApplicationHistoryRepository extends JpaRepository<ApplicationHistory, Long> {
    List<ApplicationHistory> findByApplicationIdOrderByDateAsc(Long applicationId);
}