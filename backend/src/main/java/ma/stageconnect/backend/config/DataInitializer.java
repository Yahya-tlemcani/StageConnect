package ma.stageconnect.backend.config;

import java.time.LocalDate;

import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import ma.stageconnect.backend.entity.Company;
import ma.stageconnect.backend.entity.Offer;
import ma.stageconnect.backend.entity.OfferStatus;
import ma.stageconnect.backend.entity.OfferType;
import ma.stageconnect.backend.entity.Role;
import ma.stageconnect.backend.entity.User;
import ma.stageconnect.backend.repository.CompanyRepository;
import ma.stageconnect.backend.repository.OfferRepository;
import ma.stageconnect.backend.repository.UserRepository;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final OfferRepository offerRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        if (userRepository.count() > 0) {
            return; // déjà initialisé : pas de doublons au redémarrage
        }

        Company technova = company("TechNova", "Développement logiciel", "Casablanca",
                "Éditeur de solutions web et mobiles pour le secteur bancaire.");
        Company datawave = company("DataWave", "Data et Intelligence artificielle", "Rabat",
                "Société spécialisée en analyse de données et apprentissage automatique.");
        Company greenEnergy = company("GreenEnergy Maroc", "Énergies renouvelables", "Tanger",
                "Bureau d'études et exploitant de parcs solaires et éoliens.");

        User admin = user("admin@stageconnect.ma", "Admin@123", "Salma", "Benali", Role.ADMIN, null);
        User rec1 = user("recruteur@technova.ma", "Recruiter@123", "Karim", "Alaoui", Role.RECRUITER, technova);
        User rec2 = user("recruteur@datawave.ma", "Recruiter@123", "Nadia", "Fassi", Role.RECRUITER, datawave);
        user("sara@student.ma", "Student@123", "Sara", "Idrissi", Role.STUDENT, null);
        user("omar@student.ma", "Student@123", "Omar", "Tazi", Role.STUDENT, null);
        user("lina@student.ma", "Student@123", "Lina", "Berrada", Role.STUDENT, null);

        LocalDate soon = LocalDate.now().plusMonths(2);
        LocalDate later = LocalDate.now().plusMonths(4);

        offer("Développeur Full Stack Angular / Spring Boot", "Conception et développement d'une plateforme de gestion bancaire.",
                "Casablanca", OfferType.PFE, 6, "Angular, Spring Boot, MySQL, Git", 2, soon, OfferStatus.PUBLISHED, technova, rec1);
        offer("Stage d'été : développement mobile", "Participation au développement d'une application mobile client.",
                "Casablanca", OfferType.SUMMER_INTERNSHIP, 2, "Flutter ou React Native", 3, soon, OfferStatus.PUBLISHED, technova, rec1);
        offer("Stage d'observation en DevOps", "Découverte de la chaîne CI/CD et du déploiement conteneurisé.",
                "Casablanca", OfferType.OBSERVATION_INTERNSHIP, 1, "Linux, Docker", 1, later, OfferStatus.DRAFT, technova, rec1);
        offer("PFE : modèle de prédiction de la demande", "Construction d'un modèle de prévision à partir de données de ventes.",
                "Rabat", OfferType.PFE, 6, "Python, Pandas, scikit-learn, SQL", 1, later, OfferStatus.PUBLISHED, datawave, rec2);
        offer("Stage d'été : tableaux de bord Power BI", "Création de tableaux de bord décisionnels pour des clients.",
                "Rabat", OfferType.SUMMER_INTERNSHIP, 2, "SQL, Power BI", 2, soon, OfferStatus.PUBLISHED, datawave, rec2);
        offer("PFE : supervision d'un parc solaire", "Analyse des données de production et détection d'anomalies.",
                "Tanger", OfferType.PFE, 5, "Python, IoT, Statistiques", 1, later, OfferStatus.PUBLISHED, greenEnergy, admin);

        log.info("Données de démonstration créées.");
    }

    private Company company(String name, String sector, String city, String description) {
        return companyRepository.findByName(name).orElseGet(() -> companyRepository.save(
                Company.builder().name(name).sector(sector).city(city).description(description).build()));
    }

    private User user(String email, String rawPassword, String firstName, String lastName,
                      Role role, Company company) {
        return userRepository.save(User.builder()
                .email(email)
                .password(passwordEncoder.encode(rawPassword))
                .firstName(firstName).lastName(lastName)
                .role(role).company(company)
                .school(role == Role.STUDENT ? "ENSIAS" : null)
                .fieldOfStudy(role == Role.STUDENT ? "Génie logiciel" : null)
                .build());
    }

    private void offer(String title, String description, String city, OfferType type, int months,
                       String skills, int positions, LocalDate deadline, OfferStatus status,
                       Company company, User createdBy) {
        offerRepository.save(Offer.builder()
                .title(title).description(description).city(city).type(type)
                .durationMonths(months).requiredSkills(skills).positions(positions)
                .deadline(deadline).status(status).company(company).createdBy(createdBy)
                .build());
    }
}