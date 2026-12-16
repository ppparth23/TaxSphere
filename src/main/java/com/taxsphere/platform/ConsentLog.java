package com.taxsphere.platform;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;

@Entity
@Table(name = "platform_consent_logs", indexes = {
    @Index(name = "idx_consent_user_source", columnList = "user_id, data_source, recorded_at")
})
public class ConsentLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String userId;

    @NotBlank
    @Column(nullable = false)
    private String dataSource; // e.g., TALLY_ERP, ZOHO_BOOKS, URBANCOMPANY_PAYOUT, ACCOUNT_AGGREGATOR

    @NotBlank
    @Column(nullable = false)
    private String scope;

    @Column(nullable = false)
    private boolean granted;

    @Column(nullable = false, updatable = false)
    private Instant recordedAt = Instant.now();

    public Long getId() { return id; }
    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }
    public String getDataSource() { return dataSource; }
    public void setDataSource(String dataSource) { this.dataSource = dataSource; }
    public String getScope() { return scope; }
    public void setScope(String scope) { this.scope = scope; }
    public boolean isGranted() { return granted; }
    public void setGranted(boolean granted) { this.granted = granted; }
    public Instant getRecordedAt() { return recordedAt; }
}
