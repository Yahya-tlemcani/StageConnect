package ma.stageconnect.backend.mapper;

import org.springframework.stereotype.Component;

import ma.stageconnect.backend.dto.OfferRequest;
import ma.stageconnect.backend.dto.OfferResponse;
import ma.stageconnect.backend.entity.Company;
import ma.stageconnect.backend.entity.Offer;

@Component
public class OfferMapper {

    public Offer toEntity(OfferRequest r, Company company) {
        Offer offer = new Offer();
        updateEntity(offer, r, company);
        return offer; // le statut vaut DRAFT par défaut
    }

    public void updateEntity(Offer o, OfferRequest r, Company company) {
        o.setTitle(r.title().trim());
        o.setDescription(r.description());
        o.setCity(r.city());
        o.setType(r.type());
        o.setDurationMonths(r.durationMonths());
        o.setRequiredSkills(r.requiredSkills());
        o.setPositions(r.positions());
        o.setDeadline(r.deadline());
        o.setCompany(company);
    }

    public OfferResponse toResponse(Offer o) {
        return new OfferResponse(o.getId(), o.getTitle(), o.getDescription(), o.getCity(),
                o.getType(), o.getDurationMonths(), o.getRequiredSkills(), o.getPositions(),
                o.getDeadline(), o.getStatus(),
                o.getCompany().getId(), o.getCompany().getName(), o.getCreatedAt());
    }
}