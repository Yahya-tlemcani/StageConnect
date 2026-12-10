package ma.stageconnect.backend.entity;

import java.time.LocalDateTime;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "application_history")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor @Builder
public class ApplicationHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Application application;

    @Enumerated(EnumType.STRING)
    private ApplicationStatus fromStatus; // null à la création

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ApplicationStatus toStatus;

    @ManyToOne(fetch = FetchType.LAZY)
    private User actor; // auteur de l'action

    private LocalDateTime date;

    @Column(length = 1000)
    private String comment;

    @PrePersist
    void onCreate() {
        date = LocalDateTime.now();
    }
}