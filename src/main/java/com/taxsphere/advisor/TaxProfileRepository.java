package com.taxsphere.advisor;

import org.springframework.data.jpa.repository.JpaRepository;

public interface TaxProfileRepository extends JpaRepository<TaxProfile, String> {
}
