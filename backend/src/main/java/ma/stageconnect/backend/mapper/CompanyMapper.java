package ma.stageconnect.backend.mapper;

import org.springframework.stereotype.Component;

import ma.stageconnect.backend.dto.CompanyRequest;
import ma.stageconnect.backend.dto.CompanyResponse;
import ma.stageconnect.backend.entity.Company;

@Component
public class CompanyMapper {

    public Company toEntity(CompanyRequest r) {
        return Company.builder()
                .name(r.name().trim())
                .sector(r.sector())
                .city(r.city())
                .website(r.website())
                .description(r.description())
                .build();
    }

    public void updateEntity(Company c, CompanyRequest r) {
        c.setName(r.name().trim());
        c.setSector(r.sector());
        c.setCity(r.city());
        c.setWebsite(r.website());
        c.setDescription(r.description());
    }

    public CompanyResponse toResponse(Company c) {
        return new CompanyResponse(c.getId(), c.getName(), c.getSector(),
                c.getCity(), c.getWebsite(), c.getDescription());
    }
}