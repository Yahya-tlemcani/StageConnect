package ma.stageconnect.backend.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.dto.NotificationResponse;
import ma.stageconnect.backend.entity.Company;
import ma.stageconnect.backend.entity.Notification;
import ma.stageconnect.backend.entity.Role;
import ma.stageconnect.backend.entity.User;
import ma.stageconnect.backend.exception.ResourceNotFoundException;
import ma.stageconnect.backend.repository.NotificationRepository;
import ma.stageconnect.backend.repository.UserRepository;
import ma.stageconnect.backend.security.CurrentUserService;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    // ---------- Création (appelée par les autres services, dans leur transaction) ----------

    @Transactional
    public void notifyUser(User recipient, String message, String link) {
        notificationRepository.save(Notification.builder()
                .recipient(recipient).message(message).link(link).build());
    }

    @Transactional
    public void notifyRecruiters(Company company, String message, String link) {
        if (company == null) {
            return;
        }
        userRepository.findByCompanyIdAndRoleAndEnabledTrue(company.getId(), Role.RECRUITER)
                .forEach(r -> notifyUser(r, message, link));
    }

    // ---------- Consultation par l'utilisateur connecté ----------

    @Transactional(readOnly = true)
    public List<NotificationResponse> findMine() {
        User me = currentUserService.get();
        return notificationRepository.findByRecipientIdOrderByCreatedAtDesc(me.getId())
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount() {
        return notificationRepository.countByRecipientIdAndReadFalse(currentUserService.get().getId());
    }

    @Transactional
    public NotificationResponse markAsRead(Long id) {
        User me = currentUserService.get();
        Notification n = notificationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Notification introuvable avec l'id : " + id));
        // 404 plutôt que 403 : on ne révèle pas l'existence des notifications des autres
        if (!n.getRecipient().getId().equals(me.getId())) {
            throw new ResourceNotFoundException("Notification introuvable avec l'id : " + id);
        }
        n.setRead(true);
        return toResponse(notificationRepository.save(n));
    }

    @Transactional
    public void markAllAsRead() {
        User me = currentUserService.get();
        List<Notification> unread = notificationRepository.findByRecipientIdAndReadFalse(me.getId());
        unread.forEach(n -> n.setRead(true));
        notificationRepository.saveAll(unread);
    }

    private NotificationResponse toResponse(Notification n) {
        return new NotificationResponse(n.getId(), n.getMessage(), n.isRead(), n.getLink(), n.getCreatedAt());
    }
}