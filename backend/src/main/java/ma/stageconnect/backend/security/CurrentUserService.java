package ma.stageconnect.backend.security;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.entity.User;
import ma.stageconnect.backend.repository.UserRepository;

@Service
@RequiredArgsConstructor
public class CurrentUserService {

    private final UserRepository userRepository;

    // Appelée depuis des méthodes @Transactional : l'utilisateur reste attaché à la session
    @Transactional(readOnly = true)
    public User get() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            throw new BadCredentialsException("Authentification requise.");
        }
        User user = userRepository.findByEmail(auth.getName())
                .orElseThrow(() -> new BadCredentialsException("Utilisateur inconnu."));
        // Un compte désactivé perd l'accès immédiatement, même avec un jeton encore valide
        if (!user.isEnabled()) {
            throw new AccessDeniedException("Ce compte est désactivé.");
        }
        return user;
    }
}