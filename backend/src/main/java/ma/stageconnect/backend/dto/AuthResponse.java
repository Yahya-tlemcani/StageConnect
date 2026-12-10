package ma.stageconnect.backend.dto;

public record AuthResponse(
        String token,
        String tokenType,
        long expiresInMinutes,
        UserResponse user) {
}