package com.taxsphere.platform;

import jakarta.validation.constraints.NotBlank;

public record ConsentRequest(
        @NotBlank String dataSource,
        @NotBlank String scope,
        boolean granted
) {}
