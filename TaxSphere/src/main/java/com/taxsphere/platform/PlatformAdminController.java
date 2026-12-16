package com.taxsphere.platform;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import javax.sql.DataSource;
import java.sql.Connection;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class PlatformAdminController {

    private final TaxRuleRepository taxRuleRepository;
    private final ConsentLogRepository consentLogRepository;
    private final PlatformUserRepository userRepository;
    private final PlatformAlertService alertService;
    private final AccessBoundaryService accessBoundary;
    private final PasswordEncoder passwordEncoder;
    private final DataSource dataSource;

    public PlatformAdminController(
            TaxRuleRepository taxRuleRepository,
            ConsentLogRepository consentLogRepository,
            PlatformUserRepository userRepository,
            PlatformAlertService alertService,
            AccessBoundaryService accessBoundary,
            PasswordEncoder passwordEncoder,
            DataSource dataSource) {
        this.taxRuleRepository = taxRuleRepository;
        this.consentLogRepository = consentLogRepository;
        this.userRepository = userRepository;
        this.alertService = alertService;
        this.accessBoundary = accessBoundary;
        this.passwordEncoder = passwordEncoder;
        this.dataSource = dataSource;
    }

    // ---- Annual Tax Rules ----

    @GetMapping("/admin/rules")
    public ResponseEntity<List<TaxRuleConfig>> getAllRules() {
        return ResponseEntity.ok(taxRuleRepository.findAll());
    }

    @PostMapping("/admin/rules")
    @Transactional
    public ResponseEntity<TaxRuleConfig> upsertAnnualTaxRule(@RequestBody @Valid TaxRuleConfig config) {
        if (config.isActive()) {
            List<TaxRuleConfig> currentlyActive = taxRuleRepository.findByActiveTrue();
            for (TaxRuleConfig existing : currentlyActive) {
                if (!existing.getAssessmentYear().equals(config.getAssessmentYear())) {
                    existing.setActive(false);
                    taxRuleRepository.save(existing);
                }
            }
        }
        config.setUpdatedAt(Instant.now());
        return ResponseEntity.ok(taxRuleRepository.save(config));
    }

    // ---- Role & User Management ----

    @GetMapping("/admin/users")
    public ResponseEntity<List<Map<String, Object>>> listUsers() {
        List<Map<String, Object>> sanitized = userRepository.findAll().stream()
                .map(u -> Map.<String, Object>of(
                        "username", u.getUsername(),
                        "role", u.getRole(),
                        "tenantId", u.getTenantId(),
                        "enabled", u.isEnabled(),
                        "createdAt", u.getCreatedAt().toString()))
                .toList();
        return ResponseEntity.ok(sanitized);
    }

    @PostMapping("/admin/users")
    public ResponseEntity<Map<String, Object>> createUser(@RequestBody @Valid CreateUserRequest req) {
        PlatformUser saved = userRepository.save(new PlatformUser(
                req.username(),
                passwordEncoder.encode(req.password()),
                req.role(),
                req.tenantId()
        ));
        return ResponseEntity.ok(Map.of(
                "username", saved.getUsername(),
                "role", saved.getRole(),
                "tenantId", saved.getTenantId(),
                "enabled", saved.isEnabled()
        ));
    }

    @PatchMapping("/admin/users/{username}/role")
    public ResponseEntity<Map<String, Object>> updateUserRole(
            @PathVariable String username,
            @RequestBody Map<String, String> body) {
        PlatformUser user = userRepository.findById(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + username));
        String newRole = body.get("role");
        if (newRole == null || !List.of("ADMIN", "CORPORATE", "ADVISOR", "GIG").contains(newRole)) {
            throw new IllegalArgumentException("Invalid role. Must be ADMIN, CORPORATE, ADVISOR, or GIG");
        }
        user.setRole(newRole);
        userRepository.save(user);
        return ResponseEntity.ok(Map.of("username", user.getUsername(), "role", user.getRole()));
    }

    // ---- Consent Logs (Ownership-Enforced) ----

    @PostMapping("/consents")
    public ResponseEntity<ConsentLog> recordUserConsent(
            @RequestBody @Valid ConsentRequest request,
            Authentication authentication) {
        ConsentLog log = new ConsentLog();
        log.setUserId(accessBoundary.resolveTenantId(authentication));
        log.setDataSource(request.dataSource());
        log.setScope(request.scope());
        log.setGranted(request.granted());
        return ResponseEntity.ok(consentLogRepository.save(log));
    }

    @GetMapping("/consents/me")
    public ResponseEntity<List<ConsentLog>> getMyConsents(Authentication authentication) {
        String userId = accessBoundary.resolveTenantId(authentication);
        return ResponseEntity.ok(consentLogRepository.findByUserIdOrderByRecordedAtDesc(userId));
    }

    @PostMapping("/consents/{id}/revoke")
    public ResponseEntity<ConsentLog> revokeMyConsent(@PathVariable Long id, Authentication authentication) {
        ConsentLog existing = consentLogRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Consent record not found: " + id));
        accessBoundary.assertTenantAccess(authentication, existing.getUserId());

        // Append a new immutable revocation entry instead of mutating audit history
        ConsentLog revocation = new ConsentLog();
        revocation.setUserId(existing.getUserId());
        revocation.setDataSource(existing.getDataSource());
        revocation.setScope(existing.getScope());
        revocation.setGranted(false);
        return ResponseEntity.ok(consentLogRepository.save(revocation));
    }

    @GetMapping("/admin/consents/{userId}")
    public ResponseEntity<List<ConsentLog>> getUserConsents(@PathVariable String userId) {
        return ResponseEntity.ok(consentLogRepository.findByUserIdOrderByRecordedAtDesc(userId));
    }

    // ---- Platform Alerts & Live System Health ----

    @GetMapping("/admin/alerts")
    public ResponseEntity<List<PlatformAlert>> getOpenAlerts() {
        return ResponseEntity.ok(alertService.getOpenAlerts());
    }

    @PatchMapping("/admin/alerts/{id}/resolve")
    public ResponseEntity<PlatformAlert> resolveAlert(@PathVariable Long id) {
        return ResponseEntity.ok(alertService.resolveAlert(id));
    }

    @GetMapping("/admin/health")
    public ResponseEntity<Map<String, Object>> systemHealth() {
        boolean dbUp = false;
        try (Connection conn = dataSource.getConnection()) {
            dbUp = conn.isValid(2);
        } catch (Exception ignored) {
            dbUp = false;
        }
        Runtime rt = Runtime.getRuntime();
        long usedMemMb = (rt.totalMemory() - rt.freeMemory()) / (1024 * 1024);
        long maxMemMb = rt.maxMemory() / (1024 * 1024);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("service", "TaxSphere Shared Platform");
        response.put("status", dbUp ? "UP" : "DEGRADED");
        response.put("databaseConnected", dbUp);
        response.put("jvmMemoryUsedMb", usedMemMb);
        response.put("jvmMemoryMaxMb", maxMemMb);
        response.put("activeRuleConfigs", taxRuleRepository.count());
        response.put("registeredUsers", userRepository.count());
        response.put("totalConsentRecords", consentLogRepository.count());
        response.put("openAlerts", alertService.countOpenAlerts());
        response.put("timestamp", Instant.now().toString());
        return ResponseEntity.ok(response);
    }
}
