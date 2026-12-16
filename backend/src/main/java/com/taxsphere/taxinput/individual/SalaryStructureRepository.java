package com.taxsphere.taxinput.individual;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface SalaryStructureRepository extends JpaRepository<SalaryStructureEntity, UUID> {
    Optional<SalaryStructureEntity> findByUserIdAndFinancialYear(UUID userId, String financialYear);
}
