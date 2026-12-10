package ma.stageconnect.backend.dto;

public record CompanyResponse(
        Long id,
        String name,
        String sector,
        String city,
        String website,
        String description) {
}