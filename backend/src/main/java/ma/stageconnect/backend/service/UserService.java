package ma.stageconnect.backend.service;

import java.util.List;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.dto.UserCreateRequest;
import ma.stageconnect.backend.dto.UserResponse;
import ma.stageconnect.backend.dto.UserUpdateRequest;
import ma.stageconnect.backend.entity.Company;
import ma.stageconnect.backend.entity.Role;
import ma.stageconnect.backend.entity.User;
import ma.stageconnect.backend.exception.BusinessRuleException;
import ma.stageconnect.backend.exception.ConflictException;
import ma.stageconnect.backend.exception.ResourceNotFoundException;
import ma.stageconnect.backend.mapper.UserMapper;
import ma.stageconnect.backend.repository.CompanyRepository;
import ma.stageconnect.backend.repository.UserRepository;
import ma.stageconnect.backend.security.CurrentUserService;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final CompanyRepository companyRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper mapper;
    private final CurrentUserService currentUserService;

    @Transactional(readOnly = true)
    public List<UserResponse> findAll() {
        return userRepository.findAll().stream().map(mapper::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public UserResponse findById(Long id) {
        return mapper.toResponse(getOrThrow(id));
    }

    @Transactional
    public UserResponse create(UserCreateRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("Un compte existe déjà avec cet email.");
        }
        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode(request.password()))
                .firstName(request.firstName().trim())
                .lastName(request.lastName().trim())
                .role(request.role())
                .company(resolveCompany(request.role(), request.companyId()))
                .school(request.school())
                .fieldOfStudy(request.fieldOfStudy())
                .build();
        return mapper.toResponse(userRepository.save(user));
    }

    @Transactional
    public UserResponse update(Long id, UserUpdateRequest request) {
        User me = currentUserService.get();
        User user = getOrThrow(id);
        if (me.getId().equals(id) && request.role() != Role.ADMIN) {
            throw new BusinessRuleException("Vous ne pouvez pas retirer votre propre rôle d'administrateur.");
        }
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setRole(request.role());
        user.setCompany(resolveCompany(request.role(), request.companyId()));
        user.setSchool(request.school());
        user.setFieldOfStudy(request.fieldOfStudy());
        return mapper.toResponse(userRepository.save(user));
    }

    @Transactional
    public UserResponse setEnabled(Long id, boolean enabled) {
        User me = currentUserService.get();
        if (me.getId().equals(id) && !enabled) {
            throw new BusinessRuleException("Vous ne pouvez pas désactiver votre propre compte.");
        }
        User user = getOrThrow(id);
        user.setEnabled(enabled);
        return mapper.toResponse(userRepository.save(user));
    }

    // Un recruteur doit appartenir à une entreprise ; les autres rôles n'en ont pas
    private Company resolveCompany(Role role, Long companyId) {
        if (role != Role.RECRUITER) {
            return null;
        }
        if (companyId == null) {
            throw new BusinessRuleException("Un recruteur doit être rattaché à une entreprise.");
        }
        return companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Entreprise introuvable avec l'id : " + companyId));
    }

    private User getOrThrow(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable avec l'id : " + id));
    }
}