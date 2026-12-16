package com.taxsphere.profile;

import jakarta.persistence.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;

/**
 * Persisted tax and personal profile metadata for an individual {@link com.taxsphere.user.UserAccount}.
 * Credentials (password hashes) and login emails remain isolated in the {@code users} table.
 */
@Entity
@Table(name = "user_profiles")
public class UserProfile {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "phone", length = 20)
    private String phone;

    @Column(name = "pan", length = 10)
    private String pan;

    @Column(name = "date_of_birth")
    private LocalDate dateOfBirth;

    @Column(name = "city", length = 100)
    private String city;

    @Column(name = "is_metro_city", nullable = false)
    private boolean metroCity;

    @Enumerated(EnumType.STRING)
    @Column(name = "residency_status", nullable = false, length = 16)
    private ResidencyStatus residencyStatus = ResidencyStatus.RESIDENT;

    @Enumerated(EnumType.STRING)
    @Column(name = "preferred_regime", nullable = false, length = 16)
    private TaxRegime preferredRegime = TaxRegime.NEW;

    @Column(name = "employer_name", length = 150)
    private String employerName;

    @Column(name = "designation", length = 120)
    private String designation;

    @Column(name = "employee_id", length = 64)
    private String employeeId;

    @Column(name = "uan", length = 12)
    private String uan;

    @Column(name = "employer_tan", length = 10)
    private String employerTan;

    @Column(name = "joining_date")
    private LocalDate joiningDate;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected UserProfile() {
    }

    public UserProfile(UUID userId, String fullName) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.fullName = normalizeOptionalText(fullName);
    }

    public static String normalizeOptionalText(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public static String normalizeOptionalCode(String raw) {
        String trimmed = normalizeOptionalText(raw);
        return trimmed == null ? null : trimmed.toUpperCase(Locale.ROOT);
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

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = normalizeOptionalText(fullName);
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = normalizeOptionalText(phone);
    }

    public String getPan() {
        return pan;
    }

    public void setPan(String pan) {
        this.pan = normalizeOptionalCode(pan);
    }

    public LocalDate getDateOfBirth() {
        return dateOfBirth;
    }

    public void setDateOfBirth(LocalDate dateOfBirth) {
        this.dateOfBirth = dateOfBirth;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = normalizeOptionalText(city);
    }

    public boolean isMetroCity() {
        return metroCity;
    }

    public void setMetroCity(boolean metroCity) {
        this.metroCity = metroCity;
    }

    public ResidencyStatus getResidencyStatus() {
        return residencyStatus;
    }

    public void setResidencyStatus(ResidencyStatus residencyStatus) {
        this.residencyStatus = residencyStatus;
    }

    public TaxRegime getPreferredRegime() {
        return preferredRegime;
    }

    public void setPreferredRegime(TaxRegime preferredRegime) {
        this.preferredRegime = preferredRegime;
    }

    public String getEmployerName() {
        return employerName;
    }

    public void setEmployerName(String employerName) {
        this.employerName = normalizeOptionalText(employerName);
    }

    public String getDesignation() {
        return designation;
    }

    public void setDesignation(String designation) {
        this.designation = normalizeOptionalText(designation);
    }

    public String getEmployeeId() {
        return employeeId;
    }

    public void setEmployeeId(String employeeId) {
        this.employeeId = normalizeOptionalText(employeeId);
    }

    public String getUan() {
        return uan;
    }

    public void setUan(String uan) {
        this.uan = normalizeOptionalText(uan);
    }

    public String getEmployerTan() {
        return employerTan;
    }

    public void setEmployerTan(String employerTan) {
        this.employerTan = normalizeOptionalCode(employerTan);
    }

    public LocalDate getJoiningDate() {
        return joiningDate;
    }

    public void setJoiningDate(LocalDate joiningDate) {
        this.joiningDate = joiningDate;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    @Override
    public String toString() {
        return "UserProfile{id=" + id
                + ", userId=" + userId
                + ", residencyStatus=" + residencyStatus
                + ", preferredRegime=" + preferredRegime
                + ", metroCity=" + metroCity
                + ", sensitiveFields='[REDACTED]'}";
    }
}
