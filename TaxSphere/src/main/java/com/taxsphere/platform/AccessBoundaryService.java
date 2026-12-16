package com.taxsphere.platform;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

/**
 * Enforces tenant-level and user-level access boundaries beyond coarse route RBAC.
 */
@Service
public class AccessBoundaryService {

    private final PlatformUserRepository userRepository;

    public AccessBoundaryService(PlatformUserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public boolean isAdmin(Authentication auth) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }

    public void assertTenantAccess(Authentication auth, String requestedTenantOrUserId) {
        if (auth == null) {
            throw new AccessDeniedException("Authentication required");
        }
        if (isAdmin(auth)) {
            return;
        }
        PlatformUser user = userRepository.findById(auth.getName())
                .orElseThrow(() -> new AccessDeniedException("Unknown principal"));
        boolean matchesUsername = user.getUsername().equals(requestedTenantOrUserId);
        boolean matchesTenant = user.getTenantId() != null && user.getTenantId().equals(requestedTenantOrUserId);
        if (!matchesUsername && !matchesTenant) {
            throw new AccessDeniedException("Access denied for resource scope: " + requestedTenantOrUserId);
        }
    }

    public String resolveTenantId(Authentication auth) {
        if (auth == null) {
            throw new AccessDeniedException("Authentication required");
        }
        return userRepository.findById(auth.getName())
                .map(PlatformUser::getTenantId)
                .orElse(auth.getName());
    }

    public String resolvePrimaryRole(Authentication auth) {
        if (auth == null) {
            throw new AccessDeniedException("Authentication required");
        }
        return userRepository.findById(auth.getName())
                .map(PlatformUser::getRole)
                .orElseGet(() -> auth.getAuthorities().stream()
                        .map(a -> a.getAuthority().replace("ROLE_", ""))
                        .findFirst()
                        .orElse("ADVISOR"));
    }
}
