package ma.stageconnect.backend.controller;

import java.util.List;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.dto.ApplicationHistoryResponse;
import ma.stageconnect.backend.dto.ApplicationResponse;
import ma.stageconnect.backend.dto.StatusChangeRequest;
import ma.stageconnect.backend.service.ApplicationService;
import ma.stageconnect.backend.dto.PageResponse;
import ma.stageconnect.backend.entity.ApplicationStatus;

@RestController
@RequestMapping("/api/applications")
@RequiredArgsConstructor
@Tag(name = "Candidatures")
public class ApplicationController {

    private final ApplicationService applicationService;

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('STUDENT')")
    @ResponseStatus(HttpStatus.CREATED)
    public ApplicationResponse apply(@RequestParam Long offerId,
                                     @RequestParam(required = false) String coverLetter,
                                     @RequestParam("cv") MultipartFile cv) {
        return applicationService.apply(offerId, coverLetter, cv);
    }

    // Selon le rôle : toutes (admin), celles de l'entreprise (recruteur), les siennes (étudiant)
 // Selon le rôle : toutes (admin), celles de l'entreprise (recruteur), les siennes (étudiant)
    @GetMapping
    public PageResponse<ApplicationResponse> search(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(required = false) Long offerId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String direction) {
        return applicationService.search(keyword, status, offerId, page, size, sortBy, direction);
    }

    @GetMapping("/{id}")
    public ApplicationResponse findById(@PathVariable Long id) {
        return applicationService.findById(id);
    }

    @GetMapping("/{id}/history")
    public List<ApplicationHistoryResponse> history(@PathVariable Long id) {
        return applicationService.getHistory(id);
    }

    @GetMapping("/{id}/cv")
    public ResponseEntity<byte[]> cv(@PathVariable Long id) {
        byte[] data = applicationService.getCv(id);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename("cv-" + id + ".pdf").build().toString())
                .body(data);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN','RECRUITER')")
    public ApplicationResponse changeStatus(@PathVariable Long id,
                                            @Valid @RequestBody StatusChangeRequest request) {
        return applicationService.changeStatus(id, request);
    }

    @PatchMapping("/{id}/withdraw")
    @PreAuthorize("hasRole('STUDENT')")
    public ApplicationResponse withdraw(@PathVariable Long id) {
        return applicationService.withdraw(id);
    }
}