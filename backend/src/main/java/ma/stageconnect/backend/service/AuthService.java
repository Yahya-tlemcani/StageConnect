package ma.stageconnect.backend.service;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.dto.AuthResponse;
import ma.stageconnect.backend.dto.LoginRequest;
import ma.stageconnect.backend.dto.RegisterRequest;
import ma.stageconnect.backend.dto.UserResponse;
import ma.stageconnect.backend.entity.Role;
import ma.stageconnect.backend.entity.User;
import ma.stageconnect.backend.exception.ConflictException;
import ma.stageconnect.backend.mapper.UserMapper;
import ma.stageconnect.backend.repository.UserRepository;
import ma.stageconnect.backend.security.CurrentUserService;
import ma.stageconnect.backend.security.JwtService;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final UserMapper userMapper;
    private final CurrentUserService currentUserService;

    // Inscription libre : le rôle est toujours STUDENT, jamais choisi par le client
    @Transactional
    public UserResponse register(RegisterRequest request) {
        String email = normalize(request.email());
        if (userRepository.existsByEmail(email)) {
            throw new ConflictException("Un compte existe déjà avec cet email.");
        }
        User user = User.builder()
                .email(email)
                .password(passwordEncoder.encode(request.password()))
                .firstName(request.firstName().trim())
                .lastName(request.lastName().trim())
                .role(Role.STUDENT)
                .school(request.school())
                .fieldOfStudy(request.fieldOfStudy())
                .build();
        return userMapper.toResponse(userRepository.save(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        // Même message pour "email inconnu" et "mauvais mot de passe" : on ne révèle pas lequel
        User user = userRepository.findByEmail(normalize(request.email()))
                .orElseThrow(() -> new BadCredentialsException("Email ou mot de passe incorrect."));
        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new BadCredentialsException("Email ou mot de passe incorrect.");
        }
        if (!user.isEnabled()) {
            throw new AccessDeniedException("Ce compte est désactivé. Contactez l'administrateur.");
        }
        return new AuthResponse(jwtService.generateToken(user), "Bearer",
                jwtService.getExpirationMinutes(), userMapper.toResponse(user));
    }

    @Transactional(readOnly = true)
    public UserResponse me() {
        return userMapper.toResponse(currentUserService.get());
    }

    private String normalize(String email) {
        return email.trim().toLowerCase();
    }
}