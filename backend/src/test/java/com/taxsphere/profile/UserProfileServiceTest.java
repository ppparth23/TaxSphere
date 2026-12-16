package com.taxsphere.profile;

import com.taxsphere.audit.AuditLog;
import com.taxsphere.audit.AuditLogRepository;
import com.taxsphere.audit.AuditLogService;
import com.taxsphere.auth.AccountInactiveException;
import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserProfileServiceTest {

    @Mock
    private UserProfileRepository userProfileRepository;
    @Mock
    private UserAccountRepository userAccountRepository;
    @Mock
    private AuditLogRepository auditLogRepository;

    private UserProfileService userProfileService;
    private UserAccount activeUser;
    private AuthenticatedUser principal;
    private UUID userId;

    @BeforeEach
    void setUp() {
        AuditLogService auditLogService = new AuditLogService(auditLogRepository);
        userProfileService = new UserProfileService(userProfileRepository, userAccountRepository, auditLogService);
        userId = UUID.randomUUID();
        activeUser = new UserAccount("aarav@taxsphere.in", "$2a$10$secretHashValue", "Aarav Sharma");
        ReflectionTestUtils.setField(activeUser, "id", userId);
        principal = new AuthenticatedUser(userId, activeUser.getEmail());
    }

    @Test
    void getMyProfileReturnsDefaultsWhenNotYetInitialized() {
        when(userAccountRepository.findById(userId)).thenReturn(Optional.of(activeUser));
        when(userProfileRepository.findByUserId(userId)).thenReturn(Optional.empty());

        UserProfileResponse response = userProfileService.getMyProfile(principal);

        assertThat(response.userId()).isEqualTo(userId);
        assertThat(response.email()).isEqualTo("aarav@taxsphere.in");
        assertThat(response.fullName()).isEqualTo("Aarav Sharma");
        assertThat(response.residencyStatus()).isEqualTo(ResidencyStatus.RESIDENT);
        assertThat(response.preferredRegime()).isEqualTo(TaxRegime.NEW);
        assertThat(response.isMetroCity()).isFalse();
        assertThat(response.profileInitialized()).isFalse();
    }

    @Test
    void updateMyProfileSeparatesCredentialsRedactsToStringAndOmitsSensitiveAuditValues() {
        when(userAccountRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(activeUser));
        when(userProfileRepository.findByUserId(userId)).thenReturn(Optional.empty());
        when(userProfileRepository.saveAndFlush(any(UserProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(auditLogRepository.save(any(AuditLog.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdateUserProfileRequest req = new UpdateUserProfileRequest(
                "Aarav Sharma Updated",
                "+91 98204 51729",
                "abcps4821k",
                LocalDate.of(1993, 7, 14),
                "Bengaluru",
                true,
                ResidencyStatus.RESIDENT,
                TaxRegime.OLD,
                "TechVista Cloud Systems Pvt. Ltd.",
                "Senior Staff Engineer",
                "TV-ENG-2841",
                "101429873412",
                "blrt10492f",
                LocalDate.of(2021, 6, 1)
        );

        UserProfileResponse saved = userProfileService.updateMyProfile(principal, req);

        assertThat(saved.userId()).isEqualTo(userId);
        assertThat(saved.email()).isEqualTo("aarav@taxsphere.in");
        assertThat(saved.fullName()).isEqualTo("Aarav Sharma Updated");
        assertThat(saved.pan()).isEqualTo("ABCPS4821K");
        assertThat(saved.employerTan()).isEqualTo("BLRT10492F");
        assertThat(saved.isMetroCity()).isTrue();
        assertThat(saved.preferredRegime()).isEqualTo(TaxRegime.OLD);
        assertThat(saved.profileInitialized()).isTrue();

        // Credentials and account login email in users remain untouched
        assertThat(activeUser.getEmail()).isEqualTo("aarav@taxsphere.in");
        assertThat(activeUser.getPasswordHash()).isEqualTo("$2a$10$secretHashValue");

        ArgumentCaptor<UserProfile> profileCaptor = ArgumentCaptor.forClass(UserProfile.class);
        verify(userProfileRepository).saveAndFlush(profileCaptor.capture());
        String toStringText = profileCaptor.getValue().toString();
        assertThat(toStringText)
                .doesNotContain("ABCPS4821K")
                .doesNotContain("101429873412")
                .doesNotContain("BLRT10492F")
                .doesNotContain("98204");

        ArgumentCaptor<AuditLog> auditCaptor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(auditCaptor.capture());
        AuditLog audit = auditCaptor.getValue();
        assertThat(audit.getAction()).isEqualTo("USER_PROFILE_UPDATED");
        assertThat(audit.getMetadata())
                .containsEntry("created", true)
                .containsEntry("preferredRegime", "OLD")
                .containsEntry("taxIdProvided", true)
                .doesNotContainKey("pan")
                .doesNotContainKey("uan")
                .doesNotContainKey("phone");
    }

    @Test
    void rejectsDisabledUserAccounts() {
        activeUser.setStatus(AccountStatus.DISABLED);
        when(userAccountRepository.findById(userId)).thenReturn(Optional.of(activeUser));

        assertThatThrownBy(() -> userProfileService.getMyProfile(principal))
                .isInstanceOf(AccountInactiveException.class);
    }
}
