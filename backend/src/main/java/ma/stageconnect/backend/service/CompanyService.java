package ma.stageconnect.backend.service;

import java.util.List;


import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.dto.CompanyRequest;
import ma.stageconnect.backend.dto.CompanyResponse;
import ma.stageconnect.backend.entity.Company;
import ma.stageconnect.backend.exception.ConflictException;
import ma.stageconnect.backend.exception.ResourceNotFoundException;
import ma.stageconnect.backend.mapper.CompanyMapper;
import ma.stageconnect.backend.repository.CompanyRepository;
import ma.stageconnect.backend.repository.OfferRepository;
import ma.stageconnect.backend.security.CurrentUserService;
import ma.stageconnect.backend.entity.Role;
import ma.stageconnect.backend.entity.User;
import org.springframework.security.access.AccessDeniedException;




@Service
@RequiredArgsConstructor
public class CompanyService {

    private final CompanyRepository companyRepository;
    private final OfferRepository offerRepository;
    private final CompanyMapper mapper;
    private final CurrentUserService currentUserService;

    @Transactional(readOnly = true)
    public List<CompanyResponse> findAll() {
        return companyRepository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public CompanyResponse findById(Long id) {
        return mapper.toResponse(getOrThrow(id));
    }

    @Transactional
    public CompanyResponse create(CompanyRequest request) {
        if (companyRepository.existsByName(request.name().trim())) {
            throw new ConflictException("Une entreprise nommée « " + request.name().trim() + " » existe déjà.");
        }
        return mapper.toResponse(companyRepository.save(mapper.toEntity(request)));
    }

    @Transactional
    public CompanyResponse update(Long id, CompanyRequest request) {
    	User me = currentUserService.get();
    	if (me.getRole() == Role.RECRUITER
    	        && (me.getCompany() == null || !me.getCompany().getId().equals(id))) {
    	    throw new AccessDeniedException("Vous ne pouvez modifier que votre propre entreprise.");
    	}
        Company company = getOrThrow(id);
        String newName = request.name().trim();
        if (!company.getName().equalsIgnoreCase(newName) && companyRepository.existsByName(newName)) {
            throw new ConflictException("Une entreprise nommée « " + newName + " » existe déjà.");
        }
        mapper.updateEntity(company, request);
        return mapper.toResponse(companyRepository.save(company));
    }

    @Transactional
    public void delete(Long id) {
        Company company = getOrThrow(id);
        if (offerRepository.countByCompanyId(id) > 0) {
            throw new ConflictException(
                    "Impossible de supprimer cette entreprise : elle possède des offres.");
        }
        companyRepository.delete(company);
    }

    private Company getOrThrow(Long id) {
        return companyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Entreprise introuvable avec l'id : " + id));
    }
}