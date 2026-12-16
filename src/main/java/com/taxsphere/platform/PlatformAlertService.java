package com.taxsphere.platform;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class PlatformAlertService {

    private final PlatformAlertRepository alertRepository;

    public PlatformAlertService(PlatformAlertRepository alertRepository) {
        this.alertRepository = alertRepository;
    }

    @Transactional
    public PlatformAlert raiseAlert(
            String module,
            String tenantId,
            AlertSeverity severity,
            String alertType,
            String message,
            String referenceId) {
        if (referenceId != null && alertRepository.existsByModuleAndTenantIdAndAlertTypeAndReferenceIdAndResolvedFalse(
                module, tenantId, alertType, referenceId)) {
            return null;
        }
        PlatformAlert alert = new PlatformAlert();
        alert.setModule(module);
        alert.setTenantId(tenantId);
        alert.setSeverity(severity);
        alert.setAlertType(alertType);
        alert.setMessage(message);
        alert.setReferenceId(referenceId);
        return alertRepository.save(alert);
    }

    @Transactional(readOnly = true)
    public List<PlatformAlert> getOpenAlerts() {
        return alertRepository.findByResolvedFalseOrderByCreatedAtDesc();
    }

    @Transactional(readOnly = true)
    public List<PlatformAlert> getAlertsForModuleTenant(String module, String tenantId) {
        return alertRepository.findByModuleAndTenantIdOrderByCreatedAtDesc(module, tenantId);
    }

    @Transactional
    public PlatformAlert resolveAlert(Long id) {
        PlatformAlert alert = alertRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Alert not found: " + id));
        alert.setResolved(true);
        alert.setResolvedAt(Instant.now());
        return alertRepository.save(alert);
    }

    @Transactional(readOnly = true)
    public long countOpenAlerts() {
        return alertRepository.countByResolvedFalse();
    }
}
