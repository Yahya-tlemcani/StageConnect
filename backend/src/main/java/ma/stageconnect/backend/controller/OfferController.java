package ma.stageconnect.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import ma.stageconnect.backend.dto.OfferRequest;
import ma.stageconnect.backend.dto.OfferResponse;
import ma.stageconnect.backend.service.OfferService;
import ma.stageconnect.backend.dto.PageResponse;
import ma.stageconnect.backend.entity.OfferStatus;
import ma.stageconnect.backend.entity.OfferType;

@RestController
@RequestMapping("/api/offers")
@RequiredArgsConstructor
@Tag(name = "Offres")
public class OfferController {

    private final OfferService offerService;

    @GetMapping
    public PageResponse<OfferResponse> search(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) OfferType type,
            @RequestParam(required = false) OfferStatus status,
            @RequestParam(required = false) String city,
            @RequestParam(required = false) Long companyId,
            @RequestParam(defaultValue = "false") boolean mine,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String direction) {
        return offerService.search(keyword, type, status, city, companyId, mine, page, size, sortBy, direction);
    }

    @GetMapping("/{id}")
    public OfferResponse findById(@PathVariable Long id) {
        return offerService.findById(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OfferResponse create(@Valid @RequestBody OfferRequest request) {
        return offerService.create(request);
    }

    @PutMapping("/{id}")
    public OfferResponse update(@PathVariable Long id, @Valid @RequestBody OfferRequest request) {
        return offerService.update(id, request);
    }

    @PatchMapping("/{id}/publish")
    public OfferResponse publish(@PathVariable Long id) {
        return offerService.publish(id);
    }

    @PatchMapping("/{id}/close")
    public OfferResponse close(@PathVariable Long id) {
        return offerService.close(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        offerService.delete(id);
    }
}