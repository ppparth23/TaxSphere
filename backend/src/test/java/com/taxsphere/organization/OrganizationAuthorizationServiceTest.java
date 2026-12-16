package com.taxsphere.organization;

import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrganizationAuthorizationServiceTest {

    @Mock
    private UserAccountRepository userRepository;
    @Mock
    private OrganizationRepository organizationRepository;
    @Mock
    private OrganizationMembershipRepository membershipRepository;

    private OrganizationAuthorizationService authorizationService;

    @BeforeEach
    void setUp() {
        authorizationService = new OrganizationAuthorizationService(
                userRepository,
                organizationRepository,
                membershipRepository
        );
    }

    @Test
    void enforcesRoleHierarchyAndActiveStates() {
        UserAccount adminUser = new UserAccount("admin@example.com", "hash", "Admin");
        Organization org = new Organization("Acme Pvt Ltd", null, null, null, adminUser.getId());
        OrganizationMembership membership = new OrganizationMembership(
                org.getId(), adminUser.getId(), OrganizationRole.ADMIN, adminUser.getId());

        when(userRepository.findById(adminUser.getId())).thenReturn(Optional.of(adminUser));
        when(membershipRepository.findByOrganizationIdAndUserIdAndStatus(
                org.getId(), adminUser.getId(), MembershipStatus.ACTIVE))
                .thenReturn(Optional.of(membership));
        when(organizationRepository.findById(org.getId())).thenReturn(Optional.of(org));

        AuthenticatedUser principal = new AuthenticatedUser(adminUser.getId(), adminUser.getEmail());

        assertThat(authorizationService.requireActiveMember(principal, org.getId()).getRole())
                .isEqualTo(OrganizationRole.ADMIN);
        assertThat(authorizationService.requireRole(principal, org.getId(), OrganizationRole.ADMIN).getRole())
                .isEqualTo(OrganizationRole.ADMIN);

        assertThatThrownBy(() -> authorizationService.requireRole(principal, org.getId(), OrganizationRole.OWNER))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("Insufficient organization role");
    }

    @Test
    void rejectsInactiveUserAndSuspendedOrganization() {
        UserAccount disabledUser = new UserAccount("disabled@example.com", "hash", "Disabled");
        disabledUser.setStatus(AccountStatus.DISABLED);
        UUID orgId = UUID.randomUUID();
        AuthenticatedUser disabledPrincipal = new AuthenticatedUser(disabledUser.getId(), disabledUser.getEmail());

        when(userRepository.findById(disabledUser.getId())).thenReturn(Optional.of(disabledUser));
        assertThatThrownBy(() -> authorizationService.requireActiveMember(disabledPrincipal, orgId))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("not active");

        UserAccount activeUser = new UserAccount("active@example.com", "hash", "Active");
        Organization suspendedOrg = new Organization("Suspended Corp", null, null, null, activeUser.getId());
        ReflectionTestUtils.setField(suspendedOrg, "status", OrganizationStatus.SUSPENDED);
        OrganizationMembership membership = new OrganizationMembership(
                suspendedOrg.getId(), activeUser.getId(), OrganizationRole.OWNER, activeUser.getId());

        when(userRepository.findById(activeUser.getId())).thenReturn(Optional.of(activeUser));
        when(membershipRepository.findByOrganizationIdAndUserIdAndStatus(
                suspendedOrg.getId(), activeUser.getId(), MembershipStatus.ACTIVE))
                .thenReturn(Optional.of(membership));
        when(organizationRepository.findById(suspendedOrg.getId())).thenReturn(Optional.of(suspendedOrg));

        AuthenticatedUser activePrincipal = new AuthenticatedUser(activeUser.getId(), activeUser.getEmail());
        assertThatThrownBy(() -> authorizationService.requireActiveMember(activePrincipal, suspendedOrg.getId()))
                .isInstanceOf(AccessDeniedException.class)
                .hasMessageContaining("not active");
    }
}
