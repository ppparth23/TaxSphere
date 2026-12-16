package com.taxsphere.platform;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface TaxRuleRepository extends JpaRepository<TaxRuleConfig, String> {
    Optional<TaxRuleConfig> findFirstByActiveTrueOrderByAssessmentYearDesc();
    List<TaxRuleConfig> findByActiveTrue();
}
