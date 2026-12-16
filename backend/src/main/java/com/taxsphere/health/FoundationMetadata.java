package com.taxsphere.health;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Minimal JPA entity mapped to the V1 Flyway table so Hibernate schema validation
 * verifies database schema alignment at startup.
 */
@Entity
@Table(name = "foundation_metadata")
public class FoundationMetadata {

    @Id
    private Long id;

    @Column(name = "component", nullable = false, length = 100)
    private String component;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected FoundationMetadata() {
    }

    public Long getId() {
        return id;
    }

    public String getComponent() {
        return component;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
