package ma.stageconnect.backend.util;

import java.util.Set;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

public final class PageUtils {

    private PageUtils() {
    }

    public static Pageable of(int page, int size, String sortBy, String direction,
                              Set<String> allowedSortFields, String defaultSortField) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 50);
        String field = allowedSortFields.contains(sortBy) ? sortBy : defaultSortField;
        Sort.Direction dir = "asc".equalsIgnoreCase(direction) ? Sort.Direction.ASC : Sort.Direction.DESC;
        // Second critère sur l'id : l'ordre reste stable d'une page à l'autre
        Sort sort = Sort.by(dir, field).and(Sort.by(Sort.Direction.DESC, "id"));
        return PageRequest.of(safePage, safeSize, sort);
    }
}