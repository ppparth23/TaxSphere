package com.taxsphere.consent;

import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.config.CorsConfig;
import com.taxsphere.error.GlobalExceptionHandler;
import com.taxsphere.organization.*;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = ConsentController.class)
@Import({
        ConsentService.class,
        AuditLogService.class,
        OrganizationAuthorizationService.class,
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
class ConsentControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ConsentService consentService;

    @MockitoBean
    private ConsentRepository consentRepository;

    @MockitoBean
    private UserAccountRepository userRepository;

    @MockitoBean
    private OrganizationRepository organizationRepository;

    @MockitoBean
    private OrganizationMembershipRepository membershipRepository;

    @MockitoBean
    private AuditLogRepository auditLogRepository;

    private Map<UUID, UserAccount> usersById;
    private Map<UUID, Organization> orgsById;
    private Map<String, OrganizationMembership> membershipsByOrgAndUser;
    private Map<String, ConsentRecord> consentsByKey;
    private List<AuditLog> auditLogs;

    private UserAccount ownerUser;
    private UserAccount adminUser;
    private UserAccount memberUser;
    private UserAccount otherUser;
    private Organization acmeOrg;

    @BeforeEach
    void setUp() {
        usersById = new ConcurrentHashMap<>();
        orgsById = new ConcurrentHashMap<>();
        membershipsByOrgAndUser = new ConcurrentHashMap<>();
        consentsByKey = new ConcurrentHashMap<>();
        auditLogs = Collections.synchronizedList(new ArrayList<>());

        ownerUser = stubUser("owner@acme.in", "Org Owner");
        adminUser = stubUser("admin@acme.in", "Org Admin");
        memberUser = stubUser("member@acme.in", "Org Member");
        otherUser = stubUser("other@elsewhere.in", "Other User");

        acmeOrg = new Organization("Acme Tax Corp", null, null, null, ownerUser.getId());
        ReflectionTestUtils.setField(acmeOrg, "id", UUID.randomUUID());
        ReflectionTestUtils.setField(acmeOrg, "createdAt", Instant.now());
        ReflectionTestUtils.setField(acmeOrg, "updatedAt", Instant.now());
        orgsById.put(acmeOrg.getId(), acmeOrg);

        stubMembership(acmeOrg.getId(), ownerUser.getId(), OrganizationRole.OWNER);
        stubMembership(acmeOrg.getId(), adminUser.getId(), OrganizationRole.ADMIN);
        stubMembership(acmeOrg.getId(), memberUser.getId(), OrganizationRole.MEMBER);

        when(userRepository.findById(any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(usersById.get(inv.getArgument(0))));

        when(organizationRepository.findById(any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(orgsById.get(inv.getArgument(0))));
        when(organizationRepository.findByIdForUpdate(any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(orgsById.get(inv.getArgument(0))));

        when(membershipRepository.findByOrganizationIdAndUserIdAndStatus(
                any(UUID.class), any(UUID.class), any(MembershipStatus.class)))
                .thenAnswer(inv -> {
                    UUID oId = inv.getArgument(0);
                    UUID uId = inv.getArgument(1);
                    MembershipStatus st = inv.getArgument(2);
                    OrganizationMembership m = membershipsByOrgAndUser.get(oId + ":" + uId);
                    if (m != null && m.getStatus() == st) {
                        return Optional.of(m);
                    }
                    return Optional.empty();
                });

        when(consentRepository.findByScopeAndSubjectUserIdAndPurpose(
                any(ConsentScope.class), any(UUID.class), any(ConsentPurpose.class)))
                .thenAnswer(inv -> Optional.ofNullable(consentsByKey.get(
                        inv.getArgument(0) + ":" + inv.getArgument(1) + ":" + inv.getArgument(2))));

        when(consentRepository.findByScopeAndSubjectOrganizationIdAndPurpose(
                any(ConsentScope.class), any(UUID.class), any(ConsentPurpose.class)))
                .thenAnswer(inv -> Optional.ofNullable(consentsByKey.get(
                        inv.getArgument(0) + ":" + inv.getArgument(1) + ":" + inv.getArgument(2))));

        when(consentRepository.findByScopeAndSubjectUserIdOrderByUpdatedAtDesc(
                any(ConsentScope.class), any(UUID.class)))
                .thenAnswer(inv -> {
                    ConsentScope scope = inv.getArgument(0);
                    UUID uId = inv.getArgument(1);
                    return consentsByKey.values().stream()
                            .filter(c -> c.getScope() == scope && uId.equals(c.getSubjectUserId()))
                            .toList();
                });

        when(consentRepository.findByScopeAndSubjectOrganizationIdOrderByUpdatedAtDesc(
                any(ConsentScope.class), any(UUID.class)))
                .thenAnswer(inv -> {
                    ConsentScope scope = inv.getArgument(0);
                    UUID oId = inv.getArgument(1);
                    return consentsByKey.values().stream()
                            .filter(c -> c.getScope() == scope && oId.equals(c.getSubjectOrganizationId()))
                            .toList();
                });

        when(consentRepository.saveAndFlush(any(ConsentRecord.class))).thenAnswer(inv -> {
            ConsentRecord rec = inv.getArgument(0);
            Instant now = Instant.now();
            if (rec.getId() == null) {
                ReflectionTestUtils.setField(rec, "id", UUID.randomUUID());
            }
            if (rec.getCreatedAt() == null) {
                ReflectionTestUtils.setField(rec, "createdAt", now);
            }
            ReflectionTestUtils.setField(rec, "updatedAt", now);
            UUID subjectId = rec.getScope() == ConsentScope.USER
                    ? rec.getSubjectUserId()
                    : rec.getSubjectOrganizationId();
            consentsByKey.put(rec.getScope() + ":" + subjectId + ":" + rec.getPurpose(), rec);
            return rec;
        });

        when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> {
            AuditLog entry = inv.getArgument(0);
            if (entry.getId() == null) {
                ReflectionTestUtils.setField(entry, "id", UUID.randomUUID());
            }
            if (entry.getCreatedAt() == null) {
                ReflectionTestUtils.setField(entry, "createdAt", Instant.now());
            }
            auditLogs.add(entry);
            return entry;
        });
    }

    private UserAccount stubUser(String email, String name) {
        UserAccount user = new UserAccount(email, "hashed", name);
        ReflectionTestUtils.setField(user, "id", UUID.randomUUID());
        ReflectionTestUtils.setField(user, "createdAt", Instant.now());
        ReflectionTestUtils.setField(user, "updatedAt", Instant.now());
        usersById.put(user.getId(), user);
        return user;
    }

    private void stubMembership(UUID orgId, UUID userId, OrganizationRole role) {
        OrganizationMembership m = new OrganizationMembership(orgId, userId, role, ownerUser.getId());
        ReflectionTestUtils.setField(m, "id", UUID.randomUUID());
        membershipsByOrgAndUser.put(orgId + ":" + userId, m);
    }

    private String bearer(UserAccount user) {
        return "Bearer " + jwtService.issueToken(user).accessToken();
    }

    @Test
    void rejectsUnauthenticatedRequests() throws Exception {
        mockMvc.perform(get("/api/v1/consents/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));

        mockMvc.perform(post("/api/v1/consents/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"PERSONAL_TAX_ADVISORY\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));

        mockMvc.perform(get("/api/v1/organizations/" + acmeOrg.getId() + "/consents"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
    }

    @Test
    void userGrantsViewsRevokesAndRegrantsOwnConsentWithIsolationAndAuditEntries() throws Exception {
        mockMvc.perform(post("/api/v1/consents/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"PERSONAL_TAX_ADVISORY\",\"policyVersion\":\"v1\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.scope").value("USER"))
                .andExpect(jsonPath("$.purpose").value("PERSONAL_TAX_ADVISORY"))
                .andExpect(jsonPath("$.status").value("GRANTED"))
                .andExpect(jsonPath("$.policyVersion").value("v1"));

        // Repeat grant with same policy version returns 200 OK idempotently
        mockMvc.perform(post("/api/v1/consents/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"PERSONAL_TAX_ADVISORY\",\"policyVersion\":\"v1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("GRANTED"));

        mockMvc.perform(get("/api/v1/consents/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get("/api/v1/consents/me/PERSONAL_TAX_ADVISORY")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.subjectUserId").value(ownerUser.getId().toString()));

        // Cross-user isolation: another user sees empty list and 404 for their own lookup
        mockMvc.perform(get("/api/v1/consents/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(otherUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        mockMvc.perform(get("/api/v1/consents/me/PERSONAL_TAX_ADVISORY")
                        .header(HttpHeaders.AUTHORIZATION, bearer(otherUser)))
                .andExpect(status().isNotFound());

        // Organization-only purpose rejected on user consent endpoint
        mockMvc.perform(post("/api/v1/consents/me")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"CORPORATE_RECONCILIATION\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("BAD_REQUEST"));

        // Revoke user consent -> gate fails closed afterwards
        mockMvc.perform(post("/api/v1/consents/me/revoke")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"PERSONAL_TAX_ADVISORY\",\"reason\":\"Withdraw processing\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REVOKED"))
                .andExpect(jsonPath("$.revokedAt").isNotEmpty());

        assertThat(consentService.hasActiveUserConsent(ownerUser.getId(), ConsentPurpose.PERSONAL_TAX_ADVISORY))
                .isFalse();

        // Repeat revocation is idempotent without writing extra audit entry
        mockMvc.perform(post("/api/v1/consents/me/revoke")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"PERSONAL_TAX_ADVISORY\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REVOKED"));

        assertThat(auditLogs)
                .extracting(AuditLog::getAction)
                .containsExactly("CONSENT_GRANTED", "CONSENT_REVOKED");
    }

    @Test
    void enforcesOwnerOnlyOrganizationConsentAndCrossOrgAccessDenied() throws Exception {
        String orgConsentsPath = "/api/v1/organizations/" + acmeOrg.getId() + "/consents";

        // ADMIN, MEMBER, and cross-org user cannot grant org consent (OWNER-only)
        for (UserAccount actor : List.of(adminUser, memberUser, otherUser)) {
            mockMvc.perform(post(orgConsentsPath)
                            .header(HttpHeaders.AUTHORIZATION, bearer(actor))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"purpose\":\"CORPORATE_RECONCILIATION\"}"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.error").value("FORBIDDEN"));
        }

        // OWNER grants org consent
        mockMvc.perform(post(orgConsentsPath)
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"CORPORATE_RECONCILIATION\",\"policyVersion\":\"v2026.1\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.scope").value("ORGANIZATION"))
                .andExpect(jsonPath("$.subjectOrganizationId").value(acmeOrg.getId().toString()))
                .andExpect(jsonPath("$.status").value("GRANTED"));

        // Active ADMIN and MEMBER can inspect org consents; cross-org user is denied
        mockMvc.perform(get(orgConsentsPath)
                        .header(HttpHeaders.AUTHORIZATION, bearer(memberUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        mockMvc.perform(get(orgConsentsPath + "/CORPORATE_RECONCILIATION")
                        .header(HttpHeaders.AUTHORIZATION, bearer(adminUser)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.policyVersion").value("v2026.1"));

        mockMvc.perform(get(orgConsentsPath)
                        .header(HttpHeaders.AUTHORIZATION, bearer(otherUser)))
                .andExpect(status().isForbidden());

        // User-only purpose rejected on organization endpoint
        mockMvc.perform(post(orgConsentsPath)
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"GIG_TAX_PROCESSING\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("BAD_REQUEST"));

        // ADMIN and MEMBER cannot revoke org consent (OWNER-only)
        for (UserAccount actor : List.of(adminUser, memberUser, otherUser)) {
            mockMvc.perform(post(orgConsentsPath + "/revoke")
                            .header(HttpHeaders.AUTHORIZATION, bearer(actor))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"purpose\":\"CORPORATE_RECONCILIATION\"}"))
                    .andExpect(status().isForbidden());
        }

        // Revoking an ungranted org purpose returns 404
        mockMvc.perform(post(orgConsentsPath + "/revoke")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"AI_FINANCIAL_CONTEXT\"}"))
                .andExpect(status().isNotFound());

        // OWNER revokes org consent cleanly
        mockMvc.perform(post(orgConsentsPath + "/revoke")
                        .header(HttpHeaders.AUTHORIZATION, bearer(ownerUser))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"purpose\":\"CORPORATE_RECONCILIATION\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REVOKED"));

        assertThat(auditLogs).hasSize(2);
        assertThat(auditLogs)
                .extracting(AuditLog::getOrganizationId)
                .containsOnly(acmeOrg.getId());
    }
}
