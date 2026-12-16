package com.taxsphere.platform;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataSeeder {

    @Bean
    CommandLineRunner seedInitialPlatformData(
            TaxRuleRepository ruleRepository,
            PlatformUserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        return args -> {
            if (ruleRepository.count() == 0) {
                ruleRepository.save(TaxRuleConfig.defaultRules());
            }
            if (userRepository.count() == 0) {
                userRepository.save(new PlatformUser("admin", passwordEncoder.encode("admin123"), "ADMIN", "PLATFORM"));
                userRepository.save(new PlatformUser("corp", passwordEncoder.encode("corp123"), "CORPORATE", "ACME-IND"));
                userRepository.save(new PlatformUser("salaried", passwordEncoder.encode("salaried123"), "ADVISOR", "salaried-01"));
                userRepository.save(new PlatformUser("gig", passwordEncoder.encode("gig123"), "GIG", "gig-user-01"));
            }
        };
    }
}
