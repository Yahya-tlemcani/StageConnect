package ma.stageconnect.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import ma.stageconnect.backend.entity.Notification;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByRecipientIdOrderByCreatedAtDesc(Long recipientId);
    long countByRecipientIdAndReadFalse(Long recipientId);
    
    List<Notification> findByRecipientIdAndReadFalse(Long recipientId);
}