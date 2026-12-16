package com.taxsphere.organization;

/**
 * Organization-scoped authorization roles enforced server-side.
 */
public enum OrganizationRole {
    OWNER(3),
    ADMIN(2),
    MEMBER(1);

    private final int privilegeRank;

    OrganizationRole(int privilegeRank) {
        this.privilegeRank = privilegeRank;
    }

    public boolean hasAtLeast(OrganizationRole requiredRole) {
        return this.privilegeRank >= requiredRole.privilegeRank;
    }
}
