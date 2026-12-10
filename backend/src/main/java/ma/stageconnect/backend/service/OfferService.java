package ma.stageconnect.backend.service;

import java.time.LocalDate;
import java.util.List;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.dto.OfferRequest;
import ma.stageconnect.backend.dto.OfferResponse;
import ma.stageconnect.backend.entity.Company;
import ma.stageconnect.backend.entity.Offer;
import ma.stageconnect.backend.entity.OfferStatus;
import ma.stageconnect.backend.entity.Role;
import ma.stageconnect.backend.entity.User;
import ma.stageconnect.backend.exception.BusinessRuleException;
import ma.stageconnect.backend.exception.ConflictException;
import ma.stageconnect.backend.exception.ResourceNotFoundException;
import ma.stageconnect.backend.mapper.OfferMapper;
import ma.stageconnect.backend.repository.ApplicationRepository;
import ma.stageconnect.backend.repository.CompanyRepository;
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
import ma.stageconnect.backend.entity.OfferType;
import ma.stageconnect.backend.util.PageUtils;




@Service
@RequiredArgsConstructor
public class OfferService {

    private final OfferRepository offerRepository;
    private final CompanyRepository companyRepository;
    private final ApplicationRepository applicationRepository;
    private final OfferMapper mapper;
    private final CurrentUserService currentUserService;
    private static final Set<String> SORTABLE = Set.of("title", "deadline", "createdAt", "city");

    @Transactional(readOnly = true)
    public PageResponse<OfferResponse> search(String keyword, OfferType type, OfferStatus status,
                                              String city, Long companyId, boolean mine,
                                              int page, int size, String sortBy, String direction) {
        User me = currentUserService.get();
        Pageable pageable = PageUtils.of(page, size, sortBy, direction, SORTABLE, "createdAt");

        Specification<Offer> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();

            // Visibilité selon le rôle (même règle que canView)
            switch (me.getRole()) {
                case STUDENT -> p.add(cb.equal(root.get("status"), OfferStatus.PUBLISHED));
                case RECRUITER -> {
                    Predicate published = cb.equal(root.get("status"), OfferStatus.PUBLISHED);
                    if (me.getCompany() != null) {
                        p.add(cb.or(published, cb.equal(root.get("company").get("id"), me.getCompany().getId())));
                    } else {
                        p.add(published);
                    }
                }
                default -> { } // ADMIN : tout
            }

            // « Mes offres » : uniquement celles de l'entreprise du recruteur
            if (mine && me.getRole() == Role.RECRUITER) {
                p.add(me.getCompany() == null
                        ? cb.disjunction()
                        : cb.equal(root.get("company").get("id"), me.getCompany().getId()));
            }

            if (keyword != null && !keyword.isBlank()) {
                String like = "%" + keyword.trim().toLowerCase() + "%";
                Join<Offer, Company> company = root.join("company");
                p.add(cb.or(
                        cb.like(cb.lower(root.get("title")), like),
                        cb.like(cb.lower(root.get("description")), like),
                        cb.like(cb.lower(root.get("requiredSkills")), like),
                        cb.like(cb.lower(company.get("name")), like)));
            }
            if (type != null) {
                p.add(cb.equal(root.get("type"), type));
            }
            if (status != null) {
                p.add(cb.equal(root.get("status"), status));
            }
            if (city != null && !city.isBlank()) {
                p.add(cb.like(cb.lower(root.get("city")), "%" + city.trim().toLowerCase() + "%"));
            }
            if (companyId != null) {
                p.add(cb.equal(root.get("company").get("id"), companyId));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };

        Page<Offer> result = offerRepository.findAll(spec, pageable);
        return PageResponse.from(result.map(mapper::toResponse));
    }

    @Transactional(readOnly = true)
    public OfferResponse findById(Long id) {
        User me = currentUserService.get();
        Offer offer = getOrThrow(id);
        if (!canView(offer, me)) {
            // 404 plutôt que 403 : on ne révèle pas l'existence d'une offre non publiée
            throw new ResourceNotFoundException("Offre introuvable avec l'id : " + id);
        }
        return mapper.toResponse(offer);
    }

    @Transactional
    public OfferResponse create(OfferRequest request) {
        User me = currentUserService.get();
        Company company = resolveCompanyForWrite(me, request.companyId());
        Offer offer = mapper.toEntity(request, company);
        offer.setCreatedBy(me);
        return mapper.toResponse(offerRepository.save(offer));
    }

    @Transactional
    public OfferResponse update(Long id, OfferRequest request) {
        User me = currentUserService.get();
        Offer offer = getOrThrow(id);
        assertCanManage(offer, me);
        if (offer.getStatus() == OfferStatus.CLOSED) {
            throw new BusinessRuleException("Une offre clôturée ne peut plus être modifiée.");
        }
        mapper.updateEntity(offer, request, resolveCompanyForWrite(me, request.companyId()));
        return mapper.toResponse(offerRepository.save(offer));
    }

    // DRAFT -> PUBLISHED
    @Transactional
    public OfferResponse publish(Long id) {
        Offer offer = getOrThrow(id);
        assertCanManage(offer, currentUserService.get());
        if (offer.getStatus() != OfferStatus.DRAFT) {
            throw new BusinessRuleException("Seule une offre en brouillon peut être publiée.");
        }
        if (offer.getDeadline() != null && offer.getDeadline().isBefore(LocalDate.now())) {
            throw new BusinessRuleException("La date limite est dépassée : modifiez-la avant de publier.");
        }
        offer.setStatus(OfferStatus.PUBLISHED);
        return mapper.toResponse(offerRepository.save(offer));
    }

    // PUBLISHED -> CLOSED
    @Transactional
    public OfferResponse close(Long id) {
        Offer offer = getOrThrow(id);
        assertCanManage(offer, currentUserService.get());
        if (offer.getStatus() != OfferStatus.PUBLISHED) {
            throw new BusinessRuleException("Seule une offre publiée peut être clôturée.");
        }
        offer.setStatus(OfferStatus.CLOSED);
        return mapper.toResponse(offerRepository.save(offer));
    }

    @Transactional
    public void delete(Long id) {
        Offer offer = getOrThrow(id);
        assertCanManage(offer, currentUserService.get());
        if (applicationRepository.existsByOfferId(id)) {
            throw new ConflictException(
                    "Impossible de supprimer cette offre : elle a des candidatures. Clôturez-la plutôt.");
        }
        offerRepository.delete(offer);
    }

    // ---------- Règles d'accès ----------

    // Admin : tout. Recruteur : les offres de son entreprise + les offres publiées.
    // Étudiant : uniquement les offres publiées.
    private boolean canView(Offer offer, User me) {
        if (me.getRole() == Role.ADMIN || offer.getStatus() == OfferStatus.PUBLISHED) {
            return true;
        }
        return me.getRole() == Role.RECRUITER && isOwnCompany(offer, me);
    }

    private void assertCanManage(Offer offer, User me) {
        if (me.getRole() == Role.ADMIN) {
            return;
        }
        if (me.getRole() == Role.RECRUITER && isOwnCompany(offer, me)) {
            return;
        }
        throw new AccessDeniedException("Vous ne pouvez gérer que les offres de votre entreprise.");
    }

    private boolean isOwnCompany(Offer offer, User me) {
        return me.getCompany() != null
                && me.getCompany().getId().equals(offer.getCompany().getId());
    }

    // Recruteur : toujours son entreprise (ignore le companyId envoyé). Admin : companyId obligatoire.
    private Company resolveCompanyForWrite(User me, Long requestedCompanyId) {
        if (me.getRole() == Role.RECRUITER) {
            if (me.getCompany() == null) {
                throw new BusinessRuleException("Votre compte n'est rattaché à aucune entreprise.");
            }
            return me.getCompany();
        }
        if (requestedCompanyId == null) {
            throw new BusinessRuleException("L'entreprise est obligatoire.");
        }
        return companyRepository.findById(requestedCompanyId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Entreprise introuvable avec l'id : " + requestedCompanyId));
    }

    private Offer getOrThrow(Long id) {
        return offerRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Offre introuvable avec l'id : " + id));
    }
}