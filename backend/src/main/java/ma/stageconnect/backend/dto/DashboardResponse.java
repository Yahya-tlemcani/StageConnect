package ma.stageconnect.backend.dto;

import java.util.List;

public record DashboardResponse(
        String role,
        List<Indicator> indicators,
        List<ChartPoint> applicationsByStatus,
        List<ChartPoint> applicationsPerMonth,
        List<ChartPoint> topOffers) {

    public record Indicator(String key, String label, long value) {
    }

    public record ChartPoint(String label, long value) {
    }
}