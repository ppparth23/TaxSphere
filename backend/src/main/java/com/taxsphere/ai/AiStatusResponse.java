package com.taxsphere.ai;

import java.util.List;

public record AiStatusResponse(
        boolean enabled,
        String mode,
        String provider,
        String baseUrl,
        String model,
        boolean reachable,
        boolean modelInstalled,
        List<String> installedModels,
        String statusNote
) {
}
