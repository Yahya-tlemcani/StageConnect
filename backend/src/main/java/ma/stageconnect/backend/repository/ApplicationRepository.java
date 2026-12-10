package ma.stageconnect.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import ma.stageconnect.backend.entity.Application;
import ma.stageconnect.backend.entity.ApplicationStatus;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ApplicationRepository extends JpaRepository<Application, Long>, JpaSpecificationExecutor<Application> {
    boolean existsByOfferIdAndStudentId(Long offerId, Long studentId);
    List<Application> findByStudentId(Long studentId);
    List<Application> findByOfferId(Long offerId);
    List<Application> findByOfferCompanyId(Long companyId);
    long countByStatus(ApplicationStatus status);
    long countByOfferIdAndStatus(Long offerId, ApplicationStatus status);
    boolean existsByOfferId(Long offerId);
}