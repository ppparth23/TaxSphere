package com.taxsphere.profile;

import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.config.CorsConfig;
import com.taxsphere.error.GlobalExceptionHandler;
import com.taxsphere.security.JwtAuthenticationFilter;
import com.taxsphere.security.JwtService;
import com.taxsphere.security.SecurityConfig;
import com.taxsphere.security.SecurityProblemHandlers;
import com.taxsphere.user.AccountStatus;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = UserProfileController.class)
@Import({
        UserProfileService.class,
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
class UserProfileControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private UserProfileRepository userProfileRepository;

    @MockitoBean
    private UserAccountRepository userAccountRepository;

    @MockitoBean
    private AuditLogRepository auditLogRepository;

    private Map<UUID, UserAccount> usersById;
    private Map<UUID, UserProfile> profilesByUserId;
    private List<AuditLog> auditLogs;

    private UserAccount userA;
    private UserAccount userB;

    @BeforeEach
    void setUp() {
        usersById = new ConcurrentHashMap<>();
        profilesByUserId = new ConcurrentHashMap<>();
        auditLogs = Collections.synchronizedList(new ArrayList<>());

        userA = stubUser("aarav@taxsphere.in", "Aarav Sharma");
        userB = stubUser("kabir@taxsphere.in", "Kabir Mehta");

        when(userAccountRepository.findById(any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(usersById.get(inv.getArgument(0))));
        when(userAccountRepository.findByIdForUpdate(any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(usersById.get(inv.getArgument(0))));
        when(userProfileRepository.findByUserId(any(UUID.class)))
                .thenAnswer(inv -> Optional.ofNullable(profilesByUserId.get(inv.getArgument(0))));
        when(userProfileRepository.saveAndFlush(any(UserProfile.class))).thenAnswer(inv -> {
            UserProfile p = inv.getArgument(0);
            Instant now = Instant.now();
            if (p.getId() == null) {
                ReflectionTestUtils.setField(p, "id", UUID.randomUUID());
            }
            if (p.getCreatedAt() == null) {
                ReflectionTestUtils.setField(p, "createdAt", now);
            }
            ReflectionTestUtils.setField(p, "updatedAt", now);
            profilesByUserId.put(p.getUserId(), p);
            return p;
        });
        when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> {
            AuditLog log = inv.getArgument(0);
            if (log.getId() == null) {
                ReflectionTestUtils.setField(log, "id", UUID.randomUUID());
            }
            if (log.getCreatedAt() == null) {
                ReflectionTestUtils.setField(log, "createdAt", Instant.now());
            }
            auditLogs.add(log);
            return log;
        });
    }

    private UserAccount stubUser(String email, String displayName) {
        UserAccount account = new UserAccount(email, "$2a$10$hash", displayName);
        ReflectionTestUtils.setField(account, "id", UUID.randomUUID());
        ReflectionTestUtils.setField(account, "createdAt", Instant.now());
        ReflectionTestUtils.setField(account, "updatedAt", Instant.now());
        usersById.put(account.getId(), account);
        return account;
    }

    private String bearer(UserAccount user) {
        return "Bearer " + jwtService.issueToken(user).accessToken();
    }

    @Test
    void rejectsUnauthenticatedProfileAccess() throws Exception {
        mockMvc.perform(get("/api/v1/profile"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));

        mockMvc.perform(put("/api/v1/profile")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Test\",\"residencyStatus\":\"RESIDENT\",\"preferredRegime\":\"NEW\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
    }

    @Test
    void persistsAndIsolatesCurrentUserProfileIgnoringClientSuppliedUserIdAndEmail() throws Exception {
        mockMvc.perform(get("/api/v1/profile")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(userA.getId().toString()))
                .andExpect(jsonPath("$.email").value("aarav@taxsphere.in"))
                .andExpect(jsonPath("$.fullName").value("Aarav Sharma"))
                .andExpect(jsonPath("$.profileInitialized").value(false))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        // Spoofed userId/id/email in payload cannot target userB or alter userA's login email
        String payload = """
                {
                  "userId": "%s",
                  "id": "%s",
                  "email": "spoofed@evil.com",
                  "fullName": "Aarav V. Sharma",
                  "phone": "+91 98204 51729",
                  "pan": "abcps4821k",
                  "dateOfBirth": "1993-07-14",
                  "city": "Bengaluru",
                  "isMetroCity": true,
                  "residencyStatus": "Resident",
                  "preferredRegime": "old",
                  "employerName": "TechVista Cloud Systems Pvt. Ltd.",
                  "designation": "Staff Engineer",
                  "employeeId": "TV-ENG-2841",
                  "uan": "101429873412",
                  "employerTan": "blrt10492f",
                  "joiningDate": "2021-06-01"
                }
                """.formatted(userB.getId(), userB.getId());

        mockMvc.perform(put("/api/v1/profile")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(userA.getId().toString()))
                .andExpect(jsonPath("$.email").value("aarav@taxsphere.in"))
                .andExpect(jsonPath("$.fullName").value("Aarav V. Sharma"))
                .andExpect(jsonPath("$.pan").value("ABCPS4821K"))
                .andExpect(jsonPath("$.employerTan").value("BLRT10492F"))
                .andExpect(jsonPath("$.residencyStatus").value("RESIDENT"))
                .andExpect(jsonPath("$.preferredRegime").value("OLD"))
                .andExpect(jsonPath("$.isMetroCity").value(true))
                .andExpect(jsonPath("$.profileInitialized").value(true));

        // userB's profile remains completely isolated and unaffected
        mockMvc.perform(get("/api/v1/profile")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userB)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(userB.getId().toString()))
                .andExpect(jsonPath("$.email").value("kabir@taxsphere.in"))
                .andExpect(jsonPath("$.fullName").value("Kabir Mehta"))
                .andExpect(jsonPath("$.pan").doesNotExist())
                .andExpect(jsonPath("$.profileInitialized").value(false));

        assertThat(profilesByUserId).containsOnlyKeys(userA.getId());
        assertThat(auditLogs).hasSize(1);
        assertThat(auditLogs.get(0).getMetadata()).doesNotContainKey("pan");
    }

    @Test
    void validatesPanUanTanPhoneDatesAndRegimeAndBlocksInactiveAccounts() throws Exception {
        String invalidPayload = """
                {
                  "fullName": "",
                  "phone": "not-a-phone",
                  "pan": "BADPAN123",
                  "dateOfBirth": "2099-01-01",
                  "residencyStatus": "RESIDENT",
                  "preferredRegime": "NEW",
                  "uan": "123",
                  "employerTan": "Multiple Clients",
                  "joiningDate": "2099-05-01"
                }
                """;

        mockMvc.perform(put("/api/v1/profile")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.details.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(5)));

        String badEnumPayload = """
                {
                  "fullName": "Aarav Sharma",
                  "residencyStatus": "ALIEN",
                  "preferredRegime": "NEW"
                }
                """;

        mockMvc.perform(put("/api/v1/profile")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badEnumPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("MALFORMED_JSON"));

        userA.setStatus(AccountStatus.DISABLED);
        mockMvc.perform(get("/api/v1/profile")
                        .header(HttpHeaders.AUTHORIZATION, bearer(userA)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("ACCOUNT_INACTIVE"));
    }
}
