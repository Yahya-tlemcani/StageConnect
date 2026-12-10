package ma.stageconnect.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import ma.stageconnect.backend.entity.Offer;
import ma.stageconnect.backend.entity.OfferStatus;

import java.util.List;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

// JpaSpecificationExecutor servira plus tard aux recherches et filtres combinés
public interface OfferRepository extends JpaRepository<Offer, Long>, JpaSpecificationExecutor<Offer> {
    long countByStatus(OfferStatus status);
    long countByCompanyId(Long companyId);
 // Verrou en écriture : évite que deux recruteurs acceptent en même temps au-delà du nombre de places
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from Offer o where o.id = :id")
    Optional<Offer> findByIdForUpdate(@Param("id") Long id);
    
    List<Offer> findByCompanyId(Long companyId);
}