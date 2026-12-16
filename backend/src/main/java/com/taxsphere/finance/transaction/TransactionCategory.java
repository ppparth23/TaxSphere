package com.taxsphere.finance.transaction;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.taxsphere.finance.FinanceSupport;

public enum TransactionCategory {
    SALARY_CREDIT("Salary Credit"),
    BONUS_AND_INCENTIVE("Bonus & Incentive"),
    OTHER_INCOME("Other Income"),
    HOUSEHOLD_EXPENSES("Household Expenses"),
    INVESTMENTS("Investments"),
    INSURANCE("Insurance"),
    TAX_PAYMENTS("Tax Payments"),
    LOAN_REPAYMENTS("Loan Repayments"),
    SAVINGS_TRANSFER("Savings Transfer");

    private final String label;

    TransactionCategory(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }

    @JsonCreator
    public static TransactionCategory fromValue(String raw) {
        return FinanceSupport.parseEnum(TransactionCategory.class, raw, TransactionCategory::getLabel, "category");
    }
}
