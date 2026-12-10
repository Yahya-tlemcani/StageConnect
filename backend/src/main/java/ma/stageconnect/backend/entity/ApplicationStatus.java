package ma.stageconnect.backend.entity;

public enum ApplicationStatus {
    SUBMITTED, IN_REVIEW, INTERVIEW, ACCEPTED, REJECTED, WITHDRAWN;

    // Un statut final ne peut plus être modifié
    public boolean isFinal() {
        return this == ACCEPTED || this == REJECTED || this == WITHDRAWN;
    }

    // Transitions autorisées pour un recruteur ou un administrateur
    public boolean canTransitionTo(ApplicationStatus next) {
        return switch (this) {
            case SUBMITTED -> next == IN_REVIEW || next == REJECTED;
            case IN_REVIEW -> next == INTERVIEW || next == REJECTED;
            case INTERVIEW -> next == ACCEPTED || next == REJECTED;
            default -> false;
        };
    }
}