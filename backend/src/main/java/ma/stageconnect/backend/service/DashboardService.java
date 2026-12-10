package ma.stageconnect.backend.service;

import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.dto.DashboardResponse;
import ma.stageconnect.backend.dto.DashboardResponse.ChartPoint;
import ma.stageconnect.backend.dto.DashboardResponse.Indicator;
import ma.stageconnect.backend.entity.Application;
import ma.stageconnect.backend.entity.ApplicationStatus;
import ma.stageconnect.backend.entity.Offer;
import ma.stageconnect.backend.entity.OfferStatus;
import ma.stageconnect.backend.entity.Role;
import ma.stageconnect.backend.entity.User;
import ma.stageconnect.backend.repository.ApplicationRepository;
import ma.stageconnect.backend.repository.CompanyRepository;
import ma.stageconnect.backend.repository.NotificationRepository;
import ma.stageconnect.backend.repository.OfferRepository;
import ma.stageconnect.backend.repository.UserRepository;
import ma.stageconnect.backend.security.CurrentUserService;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final ApplicationRepository applicationRepository;
    private final OfferRepository offerRepository;
    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final NotificationRepository notificationRepository;
    private final CurrentUserService currentUserService;

    @Transactional(readOnly = true)
    public DashboardResponse get() {
        User me = currentUserService.get();

        // Périmètre des candidatures selon le rôle
        List<Application> apps = switch (me.getRole()) {
            case ADMIN -> applicationRepository.findAll();
            case RECRUITER -> me.getCompany() == null
                    ? List.of()
                    : applicationRepository.findByOfferCompanyId(me.getCompany().getId());
            case STUDENT -> applicationRepository.findByStudentId(me.getId());
        };

        List<Indicator> indicators = switch (me.getRole()) {
            case ADMIN -> adminIndicators(apps);
            case RECRUITER -> recruiterIndicators(me, apps);
            case STUDENT -> studentIndicators(me, apps);
        };

        List<ChartPoint> topOffers = me.getRole() == Role.STUDENT ? List.of() : topOffers(apps);

        return new DashboardResponse(me.getRole().name(), indicators,
                byStatus(apps), perMonth(apps), topOffers);
    }

    // ---------- Indicateurs par rôle ----------

    private List<Indicator> adminIndicators(List<Application> apps) {
        return List.of(
                new Indicator("students", "Étudiants inscrits", userRepository.countByRole(Role.STUDENT)),
                new Indicator("companies", "Entreprises", companyRepository.count()),
                new Indicator("offers", "Offres publiées", offerRepository.countByStatus(OfferStatus.PUBLISHED)),
                new Indicator("applications", "Candidatures", apps.size()),
                new Indicator("accepted", "Candidatures acceptées", count(apps, ApplicationStatus.ACCEPTED)));
    }

    private List<Indicator> recruiterIndicators(User me, List<Application> apps) {
        List<Offer> offers = me.getCompany() == null
                ? List.of()
                : offerRepository.findByCompanyId(me.getCompany().getId());
        long published = offers.stream().filter(o -> o.getStatus() == OfferStatus.PUBLISHED).count();
        return List.of(
                new Indicator("offers", "Offres publiées", published),
                new Indicator("received", "Candidatures reçues", apps.size()),
                new Indicator("toProcess", "À traiter", count(apps, ApplicationStatus.SUBMITTED, ApplicationStatus.IN_REVIEW)),
                new Indicator("interviews", "Entretiens", count(apps, ApplicationStatus.INTERVIEW)),
                new Indicator("accepted", "Acceptées", count(apps, ApplicationStatus.ACCEPTED)));
    }

    private List<Indicator> studentIndicators(User me, List<Application> apps) {
        return List.of(
                new Indicator("applications", "Mes candidatures", apps.size()),
                new Indicator("inProgress", "En cours", count(apps, ApplicationStatus.SUBMITTED, ApplicationStatus.IN_REVIEW)),
                new Indicator("interviews", "Entretiens", count(apps, ApplicationStatus.INTERVIEW)),
                new Indicator("accepted", "Acceptées", count(apps, ApplicationStatus.ACCEPTED)),
                new Indicator("openOffers", "Offres ouvertes", offerRepository.countByStatus(OfferStatus.PUBLISHED)),
                new Indicator("unread", "Notifications non lues",
                        notificationRepository.countByRecipientIdAndReadFalse(me.getId())));
    }

    // ---------- Données des graphiques ----------

    // Répartition par statut (tous les statuts, y compris ceux à zéro)
    private List<ChartPoint> byStatus(List<Application> apps) {
        return Arrays.stream(ApplicationStatus.values())
                .map(s -> new ChartPoint(s.name(), count(apps, s)))
                .toList();
    }

    // Évolution sur les 6 derniers mois, du plus ancien au plus récent
    private List<ChartPoint> perMonth(List<Application> apps) {
        Map<YearMonth, Long> counts = new LinkedHashMap<>();
        YearMonth now = YearMonth.now();
        for (int i = 5; i >= 0; i--) {
            counts.put(now.minusMonths(i), 0L);
        }
        for (Application a : apps) {
            YearMonth ym = YearMonth.from(a.getCreatedAt());
            counts.computeIfPresent(ym, (k, v) -> v + 1);
        }
        List<ChartPoint> result = new ArrayList<>();
        counts.forEach((ym, v) -> result.add(new ChartPoint(ym.toString(), v)));
        return result;
    }

    // Les 5 offres qui reçoivent le plus de candidatures
    private List<ChartPoint> topOffers(List<Application> apps) {
        return apps.stream()
                .collect(Collectors.groupingBy(a -> a.getOffer().getTitle(), Collectors.counting()))
                .entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue(Comparator.reverseOrder()))
                .limit(5)
                .map(e -> new ChartPoint(e.getKey(), e.getValue()))
                .toList();
    }

    private long count(List<Application> apps, ApplicationStatus... statuses) {
        Set<ApplicationStatus> wanted = Set.of(statuses);
        return apps.stream().filter(a -> wanted.contains(a.getStatus())).count();
    }
}