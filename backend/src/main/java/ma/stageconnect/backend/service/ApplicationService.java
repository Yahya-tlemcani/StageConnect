package ma.stageconnect.backend.service;

import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.dto.ApplicationHistoryResponse;
import ma.stageconnect.backend.dto.ApplicationResponse;
import ma.stageconnect.backend.dto.StatusChangeRequest;
import ma.stageconnect.backend.entity.Application;
import ma.stageconnect.backend.entity.ApplicationHistory;
import ma.stageconnect.backend.entity.ApplicationStatus;
import ma.stageconnect.backend.entity.Offer;
import ma.stageconnect.backend.entity.OfferStatus;
import ma.stageconnect.backend.entity.Role;
import ma.stageconnect.backend.entity.User;
import ma.stageconnect.backend.exception.BusinessRuleException;
import ma.stageconnect.backend.exception.ConflictException;
import ma.stageconnect.backend.exception.ResourceNotFoundException;
import ma.stageconnect.backend.mapper.ApplicationMapper;
import ma.stageconnect.backend.repository.ApplicationHistoryRepository;
import ma.stageconnect.backend.repository.ApplicationRepository;
import ma.stageconnect.backend.repository.OfferRepository;
import ma.stageconnect.backend.security.CurrentUserService;


import java.util.ArrayList;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import ma.stageconnect.backend.dto.PageResponse;
import ma.stageconnect.backend.util.PageUtils;

@Service
@RequiredArgsConstructor
public class ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final ApplicationHistoryRepository historyRepository;
    private final OfferRepository offerRepository;
    private final NotificationService notificationService;
    private final FileStorageService fileStorage;
    private final CurrentUserService currentUserService;
    private final ApplicationMapper mapper;
    private static final Set<String> SORTABLE = Set.of("createdAt", "updatedAt", "status");

    // ---------- Postuler ----------

    @Transactional
    public ApplicationResponse apply(Long offerId, String coverLetter, MultipartFile cv) {
        User me = currentUserService.get();
        if (me.getRole() != Role.STUDENT) {
            throw new AccessDeniedException("Seuls les étudiants peuvent postuler.");
        }
        Offer offer = offerRepository.findById(offerId)
                .orElseThrow(() -> new ResourceNotFoundException("Offre introuvable avec l'id : " + offerId));

        if (offer.getStatus() != OfferStatus.PUBLISHED) {
            throw new BusinessRuleException("Cette offre n'est pas ouverte aux candidatures.");
        }
        if (offer.getDeadline() != null && offer.getDeadline().isBefore(LocalDate.now())) {
            throw new BusinessRuleException("La date limite de candidature est dépassée.");
        }
        if (applicationRepository.existsByOfferIdAndStudentId(offerId, me.getId())) {
            throw new ConflictException("Vous avez déjà postulé à cette offre.");
        }
        if (coverLetter != null && coverLetter.length() > 4000) {
            throw new BusinessRuleException("La lettre de motivation ne doit pas dépasser 4000 caractères.");
        }

        String fileName = fileStorage.storePdf(cv);
        // Si la transaction est annulée, on supprime le fichier : pas de fichier orphelin
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status == STATUS_ROLLED_BACK) {
                    fileStorage.delete(fileName);
                }
            }
        });

        Application app = applicationRepository.save(Application.builder()
                .offer(offer).student(me).cvFile(fileName)
                .coverLetter(coverLetter == null || coverLetter.isBlank() ? null : coverLetter.trim())
                .build());

        recordHistory(app, null, ApplicationStatus.SUBMITTED, me, "Candidature déposée");
        notificationService.notifyRecruiters(offer.getCompany(),
                "Nouvelle candidature de " + fullName(me) + " pour « " + offer.getTitle() + " ».",
                link(app));

        return mapper.toResponse(app);
    }

    // ---------- Faire avancer une candidature (recruteur / admin) ----------

    @Transactional
    public ApplicationResponse changeStatus(Long id, StatusChangeRequest request) {
        User me = currentUserService.get();
        Application app = getOrThrow(id);
        assertCanManage(app, me);

        ApplicationStatus from = app.getStatus();
        ApplicationStatus to = request.status();
        String comment = request.comment() == null ? null : request.comment().trim();

        if (to == ApplicationStatus.WITHDRAWN) {
            throw new BusinessRuleException("Seul l'étudiant peut retirer sa candidature.");
        }
        if (from.isFinal()) {
            throw new BusinessRuleException("Cette candidature est déjà clôturée (statut " + from + ").");
        }
        if (!from.canTransitionTo(to)) {
            throw new BusinessRuleException("Transition interdite : " + from + " → " + to + ".");
        }
        if (to == ApplicationStatus.REJECTED && (comment == null || comment.isEmpty())) {
            throw new BusinessRuleException("Un motif est obligatoire pour refuser une candidature.");
        }

        Offer offer = app.getOffer();
        boolean closeOffer = false;

        if (to == ApplicationStatus.ACCEPTED) {
            // Verrou sur l'offre : deux acceptations simultanées ne peuvent pas dépasser le nombre de places
            offer = offerRepository.findByIdForUpdate(offer.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Offre introuvable."));
            long accepted = applicationRepository.countByOfferIdAndStatus(offer.getId(), ApplicationStatus.ACCEPTED);
            if (accepted >= offer.getPositions()) {
                throw new BusinessRuleException("Toutes les places de cette offre sont déjà pourvues.");
            }
            closeOffer = accepted + 1 >= offer.getPositions() && offer.getStatus() == OfferStatus.PUBLISHED;
        }

        app.setStatus(to);
        applicationRepository.save(app);
        recordHistory(app, from, to, me, comment);

        notificationService.notifyUser(app.getStudent(), studentMessage(to, offer.getTitle()), link(app));

        if (closeOffer) {
            offer.setStatus(OfferStatus.CLOSED);
            offerRepository.save(offer);
            notificationService.notifyRecruiters(offer.getCompany(),
                    "L'offre « " + offer.getTitle() + " » a été clôturée automatiquement : toutes les places sont pourvues.",
                    "/offers/" + offer.getId());
        }
        return mapper.toResponse(app);
    }

    // ---------- Retrait par l'étudiant ----------

    @Transactional
    public ApplicationResponse withdraw(Long id) {
        User me = currentUserService.get();
        Application app = getOrThrow(id);
        if (!app.getStudent().getId().equals(me.getId())) {
            throw new AccessDeniedException("Vous ne pouvez retirer que vos propres candidatures.");
        }
        ApplicationStatus from = app.getStatus();
        if (from.isFinal()) {
            throw new BusinessRuleException("Cette candidature est déjà clôturée et ne peut plus être retirée.");
        }
        app.setStatus(ApplicationStatus.WITHDRAWN);
        applicationRepository.save(app);
        recordHistory(app, from, ApplicationStatus.WITHDRAWN, me, "Candidature retirée par l'étudiant");

        notificationService.notifyRecruiters(app.getOffer().getCompany(),
                fullName(me) + " a retiré sa candidature pour « " + app.getOffer().getTitle() + " ».",
                link(app));
        return mapper.toResponse(app);
    }

    // ---------- Consultation ----------

    // Admin : tout. Recruteur : les candidatures de son entreprise. Étudiant : les siennes.
 // Admin : tout. Recruteur : les candidatures de son entreprise. Étudiant : les siennes.
    @Transactional(readOnly = true)
    public PageResponse<ApplicationResponse> search(String keyword, ApplicationStatus status, Long offerId,
                                                    int page, int size, String sortBy, String direction) {
        User me = currentUserService.get();
        Pageable pageable = PageUtils.of(page, size, sortBy, direction, SORTABLE, "createdAt");

        Specification<Application> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            Join<Application, Offer> offer = root.join("offer");
            Join<Application, User> student = root.join("student");

            switch (me.getRole()) {
                case RECRUITER -> p.add(me.getCompany() == null
                        ? cb.disjunction()
                        : cb.equal(offer.get("company").get("id"), me.getCompany().getId()));
                case STUDENT -> p.add(cb.equal(student.get("id"), me.getId()));
                default -> { } // ADMIN : tout
            }

            if (keyword != null && !keyword.isBlank()) {
                String like = "%" + keyword.trim().toLowerCase() + "%";
                p.add(cb.or(
                        cb.like(cb.lower(student.get("firstName")), like),
                        cb.like(cb.lower(student.get("lastName")), like),
                        cb.like(cb.lower(student.get("email")), like),
                        cb.like(cb.lower(offer.get("title")), like)));
            }
            if (status != null) {
                p.add(cb.equal(root.get("status"), status));
            }
            if (offerId != null) {
                p.add(cb.equal(offer.get("id"), offerId));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };

        Page<Application> result = applicationRepository.findAll(spec, pageable);
        return PageResponse.from(result.map(mapper::toResponse));
    }

    @Transactional(readOnly = true)
    public ApplicationResponse findById(Long id) {
        Application app = getOrThrow(id);
        assertCanView(app, currentUserService.get());
        return mapper.toResponse(app);
    }

    @Transactional(readOnly = true)
    public List<ApplicationHistoryResponse> getHistory(Long id) {
        Application app = getOrThrow(id);
        assertCanView(app, currentUserService.get());
        return historyRepository.findByApplicationIdOrderByDateAsc(id)
                .stream().map(mapper::toHistoryResponse).toList();
    }

    @Transactional(readOnly = true)
    public byte[] getCv(Long id) {
        Application app = getOrThrow(id);
        assertCanView(app, currentUserService.get());
        if (app.getCvFile() == null) {
            throw new ResourceNotFoundException("Aucun CV associé à cette candidature.");
        }
        return fileStorage.load(app.getCvFile());
    }

    // ---------- Règles d'accès ----------

    private void assertCanView(Application a, User me) {
        boolean allowed = switch (me.getRole()) {
            case ADMIN -> true;
            case RECRUITER -> isOwnCompany(a, me);
            case STUDENT -> a.getStudent().getId().equals(me.getId());
        };
        if (!allowed) {
            throw new AccessDeniedException("Vous n'avez pas accès à cette candidature.");
        }
    }

    private void assertCanManage(Application a, User me) {
        if (me.getRole() == Role.ADMIN || (me.getRole() == Role.RECRUITER && isOwnCompany(a, me))) {
            return;
        }
        throw new AccessDeniedException(
                "Vous ne pouvez traiter que les candidatures des offres de votre entreprise.");
    }

    private boolean isOwnCompany(Application a, User me) {
        return me.getCompany() != null
                && me.getCompany().getId().equals(a.getOffer().getCompany().getId());
    }

    // ---------- Utilitaires ----------

    private void recordHistory(Application app, ApplicationStatus from, ApplicationStatus to,
                               User actor, String comment) {
        historyRepository.save(ApplicationHistory.builder()
                .application(app).fromStatus(from).toStatus(to).actor(actor).comment(comment).build());
    }

    private String studentMessage(ApplicationStatus status, String offerTitle) {
        String title = "« " + offerTitle + " »";
        return switch (status) {
            case IN_REVIEW -> "Votre candidature pour " + title + " est en cours d'étude.";
            case INTERVIEW -> "Vous êtes convoqué(e) à un entretien pour " + title + ".";
            case ACCEPTED -> "Félicitations ! Votre candidature pour " + title + " a été acceptée.";
            case REJECTED -> "Votre candidature pour " + title + " n'a pas été retenue.";
            default -> "Le statut de votre candidature pour " + title + " a changé.";
        };
    }

    private String fullName(User u) {
        return u.getFirstName() + " " + u.getLastName();
    }

    private String link(Application app) {
        return "/applications/" + app.getId();
    }

    private Application getOrThrow(Long id) {
        return applicationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Candidature introuvable avec l'id : " + id));
    }
}