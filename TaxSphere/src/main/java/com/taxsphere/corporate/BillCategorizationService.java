package com.taxsphere.corporate;

import org.springframework.stereotype.Service;

/**
 * Module A2: Categorizes incoming ERP bills and ledger entries using HSN/SAC codes and descriptions.
 */
@Service
public class BillCategorizationService {

    public LedgerCategory categorize(String description, String hsnSacCode) {
        if (hsnSacCode != null && !hsnSacCode.isBlank()) {
            String code = hsnSacCode.trim();
            if (code.startsWith("99831") || code.startsWith("9984")) return LedgerCategory.CLOUD_AND_SAAS;
            if (code.startsWith("8471")) return LedgerCategory.IT_HARDWARE;
            if (code.startsWith("9965") || code.startsWith("9967")) return LedgerCategory.LOGISTICS_AND_FREIGHT;
            if (code.startsWith("9963") || code.startsWith("9964")) return LedgerCategory.TRAVEL_AND_LODGING;
            if (code.startsWith("99836")) return LedgerCategory.MARKETING_AND_ADS;
            if (code.startsWith("9982") || code.startsWith("9983")) return LedgerCategory.PROFESSIONAL_SERVICES;
            if (code.startsWith("9972")) return LedgerCategory.UTILITIES_AND_RENT;
        }

        if (description == null || description.isBlank()) {
            return LedgerCategory.GENERAL_EXPENSE;
        }
        String text = description.toLowerCase();
        if (containsAny(text, "cloud", "aws", "azure", "gcp", "saas", "software", "license", "hosting")) {
            return LedgerCategory.CLOUD_AND_SAAS;
        }
        if (containsAny(text, "laptop", "server", "workstation", "monitor", "hardware", "router")) {
            return LedgerCategory.IT_HARDWARE;
        }
        if (containsAny(text, "freight", "logistics", "courier", "shipping", "transport", "cargo")) {
            return LedgerCategory.LOGISTICS_AND_FREIGHT;
        }
        if (containsAny(text, "flight", "hotel", "travel", "cab", "boarding", "airfare")) {
            return LedgerCategory.TRAVEL_AND_LODGING;
        }
        if (containsAny(text, "stationery", "printer", "paper", "pantry", "office supplies")) {
            return LedgerCategory.OFFICE_SUPPLIES;
        }
        if (containsAny(text, "audit", "legal", "consulting", "advisory", "retainer", "chartered")) {
            return LedgerCategory.PROFESSIONAL_SERVICES;
        }
        if (containsAny(text, "marketing", "campaign", "ads", "branding", "seo", "sponsorship")) {
            return LedgerCategory.MARKETING_AND_ADS;
        }
        if (containsAny(text, "rent", "lease", "electricity", "broadband", "utility")) {
            return LedgerCategory.UTILITIES_AND_RENT;
        }
        return LedgerCategory.GENERAL_EXPENSE;
    }

    private boolean containsAny(String text, String... keywords) {
        for (String kw : keywords) {
            if (text.contains(kw)) {
                return true;
            }
        }
        return false;
    }
}
