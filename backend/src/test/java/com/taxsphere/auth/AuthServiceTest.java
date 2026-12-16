package com.taxsphere.auth;

import com.taxsphere.security.JwtProperties;
import com.taxsphere.security.JwtService;
import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserAccountRepository userRepository;

    private PasswordEncoder passwordEncoder;
    private JwtService jwtService;
    private AuthService authService;

    @BeforeEach
    void setUp() {
        passwordEncoder = new BCryptPasswordEncoder();
        JwtProperties props = new JwtProperties();
        props.setSecret("test-only-hmac-sha256-key-with-sufficient-length-and-entropy-0123456789");
        props.setExpirationSeconds(900);
        props.setIssuer("taxsphere-backend");
        jwtService = new JwtService(props);
        authService = new AuthService(userRepository, passwordEncoder, jwtService);
    }

    @Test
    void registerNormalizesEmailAndHashesPasswordWithBcrypt() {
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(false);
        when(userRepository.save(any(UserAccount.class))).thenAnswer(inv -> inv.getArgument(0));

        UserResponse response = authService.register(
                new RegisterRequest("  Alice@Example.COM ", "StrongPass#2026", "  Alice Rao  "));

        ArgumentCaptor<UserAccount> captor = ArgumentCaptor.forClass(UserAccount.class);
        verify(userRepository).save(captor.capture());
        UserAccount saved = captor.getValue();

        assertThat(saved.getEmail()).isEqualTo("alice@example.com");
        assertThat(saved.getDisplayName()).isEqualTo("Alice Rao");
        assertThat(saved.getStatus()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(saved.getPasswordHash()).startsWith("$2");
        assertThat(saved.getPasswordHash()).isNotEqualTo("StrongPass#2026");
        assertThat(passwordEncoder.matches("StrongPass#2026", saved.getPasswordHash())).isTrue();
        assertThat(response.email()).isEqualTo("alice@example.com");
    }

    @Test
    void registerRejectsDuplicateNormalizedEmail() {
        when(userRepository.existsByEmail("alice@example.com")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(
                new RegisterRequest("ALICE@example.com", "StrongPass#2026", "Alice")))
                .isInstanceOf(DuplicateEmailException.class);
    }

    @Test
    void loginVerifiesBcryptPasswordAndReturnsShortLivedJwt() {
        String hash = passwordEncoder.encode("StrongPass#2026");
        UserAccount user = new UserAccount("alice@example.com", hash, "Alice Rao");
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));

        LoginResponse login = authService.login(new LoginRequest(" ALICE@example.com ", "StrongPass#2026"));

        assertThat(login.tokenType()).isEqualTo("Bearer");
        assertThat(login.expiresInSeconds()).isEqualTo(900);
        assertThat(login.accessToken()).isNotBlank();
        assertThat(jwtService.parseAndVerify(login.accessToken()).email()).isEqualTo("alice@example.com");
    }

    @Test
    void loginRejectsWrongPasswordOrUnknownEmail() {
        String hash = passwordEncoder.encode("StrongPass#2026");
        UserAccount user = new UserAccount("alice@example.com", hash, "Alice Rao");
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(user));
        when(userRepository.findByEmail("missing@example.com")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> authService.login(new LoginRequest("alice@example.com", "WrongPassword")))
                .isInstanceOf(BadCredentialsException.class);

        assertThatThrownBy(() -> authService.login(new LoginRequest("missing@example.com", "StrongPass#2026")))
                .isInstanceOf(BadCredentialsException.class);
    }
}
