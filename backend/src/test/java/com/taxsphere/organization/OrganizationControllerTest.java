package com.taxsphere.organization;

import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.config.CorsConfig;
import com.taxsphere.error.GlobalExceptionHandler;
import com.taxsphere.security.JwtAuthenticationFilter;
import com.taxsphere.security.JwtService;
import com.taxsphere.security.SecurityConfig;
import com.taxsphere.security.SecurityProblemHandlers;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = OrganizationController.class)
@Import({
        OrganizationService.class,
        OrganizationAuthorizationService.class,
        AuditLogService.class,
        GlobalExceptionHandler.class,
        CorsConfig.class,
        SecurityConfig.class,
        JwtAuthenticationFilter.class,
        SecurityProblemHandlers.class,
        JwtService.class
})
@TestPropertySource(properties = {
        "taxsphere.security.jwt.secret=test-only-hmac-sha256-key-with-sufficient-length-and-entropy-0123456789",
        "taxsphere.security.jwt.expiration-seconds=900",
        "taxsphere.security.jwt.issuer=taxsphere-backend"
})
class OrganizationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private UserAccountRepository userRepository;

    @MockitoBean
    private OrganizationRepository organizationRepository;

    @MockitoBean
    private OrganizationMembershipRepository membershipRepository;

    @MockitoBean
    private AuditLogRepository auditLogRepository;

    private Map<UUID, UserAccount> usersById;
    private Map<String, UserAccount> usersByEmail;
    private Map<UUID, Organization> orgsById;
    private Map<UUID, OrganizationMembership> membershipsById;
    private List<AuditLog> auditLogs;

    private UserAccount ownerUser;
    private UserAccount secondOwnerUser;
    private UserAccount adminUser;
    private UserAccount memberUser;
    private UserAccount outsiderUser;

    @BeforeEach
    void setUp() {
        usersById = new ConcurrentHashMap<>();
        usersByEmail = new ConcurrentHashMap<>();
        orgsById = new ConcurrentHashMap<>();
        membershipsById = new ConcurrentHashMap<>();
        auditLogs = Collections.synchronizedList(new ArrayList<>());

        when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> {
            AuditLog logEntry = inv.getArgument(0);
            if (logEntry.getId() == null) {
                ReflectionTestUtils.setField(logEntry, "id", UUID.randomUUID());
            }
            if (logEntry.getCreatedAt() == null) {
                ReflectionTestUtils.setField(logEntry, "createdAt", Instant.now());
            }
            auditLogs.add(logEntry);
            return logEntry;
        });

        ownerUser = registerStubUser("owner@acme.in", "Owner One");
        secondOwnerUser = registerStubUser("owner2@acme.in", "Owner Two");
        adminUser = registerStubUser("admin@acme.in", "Admin User");
        memberUser = registerStubUser("member@acme.in", "Member User");
        outsiderUser = registerStubUser("outsider@other.in", "Outsider User");

        when(userRepository.findById(any(UUID.class))).thenAnswer(inv -> Optional.ofNullable(usersById.get(inv.getArgument(0))));
        when(userRepository.findByEmail(anyString())).thenAnswer(inv -> Optional.ofNullable(usersByEmail.get(inv.getArgument(0))));
        when(userRepository.findAllById(any())).thenAnswer(inv -> {
            Iterable<UUID> ids = inv.getArgument(0);
            List<UserAccount> out = new ArrayList<>();
            for (UUID id : ids) {
                UserAccount u = usersById.get(id);
                if (u != null) out.add(u);
            }
            return out;
        });

        when(organizationRepository.existsByGstin(anyString())).thenAnswer(inv -> {
            String gstin = inv.getArgument(0);
            return orgsById.values().stream().anyMatch(o -> gstin.equals(o.getGstin()));
        });
        when(organizationRepository.saveAndFlush(any(Organization.class))).thenAnswer(inv -> {
            Organization org = inv.getArgument(0);
            if (org.getCreatedAt() == null) {
                ReflectionTestUtils.setField(org, "createdAt", Instant.now());
            }
            ReflectionTestUtils.setField(org, "updatedAt", Instant.now());
            orgsById.put(org.getId(), org);
            return org;
        });
        when(organizationRepository.findById(any(UUID.class))).thenAnswer(inv -> Optional.ofNullable(orgsById.get(inv.getArgument(0))));
        when(organizationRepository.findByIdForUpdate(any(UUID.class))).thenAnswer(inv -> Optional.ofNullable(orgsById.get(inv.getArgument(0))));
        when(organizationRepository.findByIdInOrderByCreatedAtDesc(anyList())).thenAnswer(inv -> {
            List<UUID> ids = inv.getArgument(0);
            return orgsById.values().stream()
                    .filter(o -> ids.contains(o.getId()))
                    .sorted(Comparator.comparing(Organization::getCreatedAt).reversed())
                    .toList();
        });

        when(membershipRepository.save(any(OrganizationMembership.class))).thenAnswer(inv -> saveMembership(inv.getArgument(0)));
        when(membershipRepository.saveAndFlush(any(OrganizationMembership.class))).thenAnswer(inv -> saveMembership(inv.getArgument(0)));

        when(membershipRepository.findByUserIdAndStatusOrderByCreatedAtDesc(any(UUID.class), any(MembershipStatus.class)))
                .thenAnswer(inv -> {
                    UUID userId = inv.getArgument(0);
                    MembershipStatus status = inv.getArgument(1);
                    return membershipsById.values().stream()
                            .filter(m -> m.getUserId().equals(userId) && m.getStatus() == status)
                            .sorted(Comparator.comparing(OrganizationMembership::getCreatedAt).reversed())
                            .toList();
                });

        when(membershipRepository.findByOrganizationIdAndUserId(any(UUID.class), any(UUID.class)))
                .thenAnswer(inv -> {
                    UUID orgId = inv.getArgument(0);
                    UUID userId = inv.getArgument(1);
                    return membershipsById.values().stream()
                            .filter(m -> m.getOrganizationId().equals(orgId) && m.getUserId().equals(userId))
                            .findFirst();
                });

        when(membershipRepository.findByOrganizationIdAndUserIdAndStatus(
                any(UUID.class), any(UUID.class), any(MembershipStatus.class)))
                .thenAnswer(inv -> {
                    UUID orgId = inv.getArgument(0);
                    UUID userId = inv.getArgument(1);
                    MembershipStatus status = inv.getArgument(2);
                    return membershipsById.values().stream()
                            .filter(m -> m.getOrganizationId().equals(orgId)
                                    && m.getUserId().equals(userId)
                                    && m.getStatus() == status)
                            .findFirst();
                });

        when(membershipRepository.findByOrganizationIdAndStatusOrderByCreatedAtAsc(
                any(UUID.class), any(MembershipStatus.class)))
                .thenAnswer(inv -> {
                    UUID orgId = inv.getArgument(0);
                    MembershipStatus status = inv.getArgument(1);
                    return membershipsById.values().stream()
                            .filter(m -> m.getOrganizationId().equals(orgId) && m.getStatus() == status)
                            .sorted(Comparator.comparing(OrganizationMembership::getCreatedAt))
                            .toList();
                });

        when(membershipRepository.countByOrganizationIdAndRoleAndStatus(
                any(UUID.class), any(OrganizationRole.class), any(MembershipStatus.class)))
                .thenAnswer(inv -> {
                    UUID orgId = inv.getArgument(0);
                    OrganizationRole role = inv.getArgument(1);
                    MembershipStatus status = inv.getArgument(2);
                    return membershipsById.values().stream()
                            .filter(m -> m.getOrganizationId().equals(orgId)
                                    && m.getRole() == role
                                    && m.getStatus() == status)
                            .count();
                });
    }

    private UserAccount registerStubUser(String email, String displayName) {
        UserAccount user = new UserAccount(email, "bcrypt-hash", displayName);
        ReflectionTestUtils.setField(user, "createdAt", Instant.now());
        ReflectionTestUtils.setField(user, "updatedAt", Instant.now());
        usersById.put(user.getId(), user);
        usersByEmail.put(user.getEmail(), user);
        return user;
    }

    private OrganizationMembership saveMembership(OrganizationMembership m) {
        if (m.getCreatedAt() == null) {
            ReflectionTestUtils.setField(m, "createdAt", Instant.now());
        }
        ReflectionTestUtils.setField(m, "updatedAt", Instant.now());
        membershipsById.put(m.getId(), m);
        return m;
    }

    private String bearer(UserAccount user) {
        return "Bearer " + jwtService.issueToken(user).accessToken();
    }

    @Test
    void rejectsUnauthenticatedRequestsOnAllOrganizationEndpoints() throws Exception {
        UUID randomOrgId = UUID.randomUUID();
        UUID randomUserId = UUID.randomUUID();

        mockMvc.perform(post("/api/v1/organizations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Acme Tech\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/organizations"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/organizations/" + randomOrgId))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/organizations/" + randomOrgId + "/members")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"member@acme.in\",\"role\":\"MEMBER\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/v1/organizations/" + randomOrgId + "/members/" + randomUserId))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void creatorBecomesOwnerAndAuthorizedMembersCanViewWhileOutsidersAreDenied() throws Exception {
        String createBody = mockMvc.perform(post("/api/v1/organizations")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"TechVista Cloud Pvt Ltd\",\"gstin\":\"29aabct8492k1z4\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNotEmpty())
                .andExpect(jsonPath("$.name").value("TechVista Cloud Pvt Ltd"))
                .andExpect(jsonPath("$.gstin").value("29AABCT8492K1Z4"))
                .andExpect(jsonPath("$.myRole").value("OWNER"))
                .andReturn()
                .getResponse()
                .getContentAsString();

        String orgId = com.jayway.jsonpath.JsonPath.read(createBody, "$.id");

        // Owner lists own organizations
        mockMvc.perform(get("/api/v1/organizations")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(orgId))
                .andExpect(jsonPath("$[0].myRole").value("OWNER"));

        // Owner adds memberUser as MEMBER
        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"member@acme.in\",\"role\":\"MEMBER\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("MEMBER"))
                .andExpect(jsonPath("$.email").value("member@acme.in"));

        // Active member can view org and see myRole=MEMBER
        mockMvc.perform(get("/api/v1/organizations/" + orgId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(orgId))
                .andExpect(jsonPath("$.myRole").value("MEMBER"));

        // Outsider from another org is denied (cross-organization denial) and sees no orgs
        mockMvc.perform(get("/api/v1/organizations/" + orgId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(outsiderUser)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("FORBIDDEN"));

        mockMvc.perform(get("/api/v1/organizations")
                        .header(HttpHeaders.AUTHORIZATION, bearer(outsiderUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void enforcesOwnerOnlyMembershipMutationsAndIgnoresClientSuppliedRoles() throws Exception {
        String createBody = mockMvc.perform(post("/api/v1/organizations")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Role Guard Corp\"}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        String orgId = com.jayway.jsonpath.JsonPath.read(createBody, "$.id");

        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@acme.in\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"member@acme.in\",\"role\":\"MEMBER\"}"))
                .andExpect(status().isCreated());

        // ADMIN cannot add or remove members (OWNER-only), even if client passes forged role header/param
        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminUser))
                        .header("X-Organization-Role", "OWNER")
                        .queryParam("role", "OWNER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"outsider@other.in\",\"role\":\"MEMBER\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("FORBIDDEN"));

        mockMvc.perform(delete("/api/v1/organizations/" + orgId + "/members/" + memberUser.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminUser))
                        .header("X-Organization-Role", "OWNER"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("FORBIDDEN"));

        // MEMBER cannot list members or mutate memberships
        mockMvc.perform(get("/api/v1/organizations/" + orgId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser))
                        .header("X-Organization-Role", "OWNER"))
                .andExpect(status().isForbidden());

        // ADMIN and OWNER can list members
        mockMvc.perform(get("/api/v1/organizations/" + orgId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));
    }

    @Test
    void rejectsDuplicateMembershipAndProtectsLastOwner() throws Exception {
        String createBody = mockMvc.perform(post("/api/v1/organizations")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Continuity Systems\"}"))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        String orgId = com.jayway.jsonpath.JsonPath.read(createBody, "$.id");

        // Adding already-active owner returns 409 Conflict
        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"OWNER@acme.in\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("MEMBERSHIP_ALREADY_EXISTS"));

        // Removing the sole owner is blocked with 409 Conflict
        mockMvc.perform(delete("/api/v1/organizations/" + orgId + "/members/" + ownerUser.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("LAST_OWNER_CANNOT_BE_REMOVED"));

        // Add a second owner, then removing the first owner succeeds
        mockMvc.perform(post("/api/v1/organizations/" + orgId + "/members")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"owner2@acme.in\",\"role\":\"OWNER\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(delete("/api/v1/organizations/" + orgId + "/members/" + ownerUser.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isNoContent());

        // First owner is now revoked and loses access
        mockMvc.perform(get("/api/v1/organizations/" + orgId)
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isForbidden());

        // Remaining sole owner cannot be removed
        mockMvc.perform(delete("/api/v1/organizations/" + orgId + "/members/" + secondOwnerUser.getId())
                        .header(HttpHeaders.AUTHORIZATION, bearer(secondOwnerUser)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("LAST_OWNER_CANNOT_BE_REMOVED"));

        // Verify transactional audit entries exist for valid mutations and none for rejected last-owner removal
        org.assertj.core.api.Assertions.assertThat(auditLogs)
                .extracting(AuditLog::getAction)
                .containsExactly(
                        "ORGANIZATION_CREATED",
                        "ORGANIZATION_MEMBER_ADDED",
                        "ORGANIZATION_MEMBER_REMOVED"
                );
    }
}
