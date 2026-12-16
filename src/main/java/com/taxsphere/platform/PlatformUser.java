package com.taxsphere.platform;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "platform_users")
public class PlatformUser {

    @Id
    @Column(nullable = false, length = 80)
    private String username;

    @Column(nullable = false)
    private String passwordHash;

    @Column(nullable = false, length = 30)
    private String role; // ADMIN, CORPORATE, ADVISOR, GIG

    @Column(nullable = false, length = 80)
    private String tenantId; // e.g., ACME-IND for corporate, gig-user-01 for gig worker

    @Column(nullable = false)
    private boolean enabled = true;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    public PlatformUser() {}

    public PlatformUser(String username, String passwordHash, String role, String tenantId) {
        this.username = username;
        this.passwordHash = passwordHash;
        this.role = role;
        this.tenantId = tenantId;
    }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public Instant getCreatedAt() { return createdAt; }
}
