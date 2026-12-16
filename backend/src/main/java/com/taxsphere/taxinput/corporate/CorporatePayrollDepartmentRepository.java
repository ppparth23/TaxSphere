package com.taxsphere.taxinput.corporate;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CorporatePayrollDepartmentRepository extends JpaRepository<CorporatePayrollDepartmentEntity, UUID> {
    Page<CorporatePayrollDepartmentEntity> findByOrganizationIdAndFinancialYear(
            UUID organizationId, String financialYear, Pageable pageable);

    List<CorporatePayrollDepartmentEntity> findByOrganizationIdAndFinancialYearOrderByCreatedAtDesc(
            UUID organizationId, String financialYear);

    Optional<CorporatePayrollDepartmentEntity> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
