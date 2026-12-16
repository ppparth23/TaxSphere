package com.taxsphere.consent;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Persisted explicit consent record for either a user or an organization and a specific purpose.
 */
@Entity
@Table(name = "consents")
public class ConsentRecord {

    @Id
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "scope", nullable = false, length = 32)
    private ConsentScope scope;

    @Column(name = "subject_user_id")
    private UUID subjectUserId;

    @Column(name = "subject_organization_id")
    private UUID subjectOrganizationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "purpose", nullable = false, length = 64)
    private ConsentPurpose purpose;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private ConsentStatus status;

    @Column(name = "policy_version", nullable = false, length = 32)
    private String policyVersion;

    @Column(name = "granted_by")
    private UUID grantedBy;

    @Column(name = "granted_at")
    private Instant grantedAt;

    @Column(name = "revoked_by")
    private UUID revokedBy;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ConsentRecord() {
    }

    public static ConsentRecord forUser(UUID userId, ConsentPurpose purpose, String policyVersion, UUID actorUserId, Instant now) {
        ConsentRecord record = new ConsentRecord();
        record.id = UUID.randomUUID();
        record.scope = ConsentScope.USER;
        record.subjectUserId = userId;
        record.subjectOrganizationId = null;
        record.purpose = purpose;
        record.status = ConsentStatus.GRANTED;
        record.policyVersion = policyVersion;
        record.grantedBy = actorUserId;
        record.grantedAt = now;
        return record;
    }

    public static ConsentRecord forOrganization(UUID organizationId, ConsentPurpose purpose, String policyVersion, UUID actorUserId, Instant now) {
        ConsentRecord record = new ConsentRecord();
        record.id = UUID.randomUUID();
        record.scope = ConsentScope.ORGANIZATION;
        record.subjectUserId = null;
        record.subjectOrganizationId = organizationId;
        record.purpose = purpose;
        record.status = ConsentStatus.GRANTED;
        record.policyVersion = policyVersion;
        record.grantedBy = actorUserId;
        record.grantedAt = now;
        return record;
    }

    @PrePersist
    void onCreate() {
        if (this.id == null) {
            this.id = UUID.randomUUID();
        }
        Instant now = Instant.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public void markGranted(UUID actorUserId, String policyVersion, Instant now) {
        this.status = ConsentStatus.GRANTED;
        this.policyVersion = policyVersion;
        this.grantedBy = actorUserId;
        this.grantedAt = now;
        this.revokedBy = null;
        this.revokedAt = null;
    }

    public void markRevoked(UUID actorUserId, Instant now) {
        this.status = ConsentStatus.REVOKED;
        this.revokedBy = actorUserId;
        this.revokedAt = now;
    }

    public UUID getId() {
        return id;
    }

    public ConsentScope getScope() {
        return scope;
    }

    public UUID getSubjectUserId() {
        return subjectUserId;
    }

    public UUID getSubjectOrganizationId() {
        return subjectOrganizationId;
    }

    public ConsentPurpose getPurpose() {
        return purpose;
    }

    public ConsentStatus getStatus() {
        return status;
    }

    public String getPolicyVersion() {
        return policyVersion;
    }

    public UUID getGrantedBy() {
        return grantedBy;
    }

    public Instant getGrantedAt() {
        return grantedAt;
    }

    public UUID getRevokedBy() {
        return revokedBy;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
