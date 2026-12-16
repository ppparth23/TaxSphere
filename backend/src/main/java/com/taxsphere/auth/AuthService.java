package com.taxsphere.auth;

import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.security.JwtService;
import com.taxsphere.user.AccountStatus;
import com.taxsphere.user.UserAccount;
import com.taxsphere.user.UserAccountRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles user registration, credential verification, and current-user lookup.
 * Never logs raw passwords, password hashes, or JWT tokens.
 */
@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserAccountRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserAccountRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public UserResponse register(RegisterRequest request) {
        String normalizedEmail = UserAccount.normalizeEmail(request.email());
        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateEmailException("An account with this email already exists.");
        }

        String passwordHash = passwordEncoder.encode(request.password());
        UserAccount account = new UserAccount(normalizedEmail, passwordHash, request.displayName());

        try {
            UserAccount saved = userRepository.save(account);
            log.info("Registered new user account id={}", saved.getId());
            return UserResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateEmailException("An account with this email already exists.");
        }
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String normalizedEmail = UserAccount.normalizeEmail(request.email());
        UserAccount user = userRepository.findByEmail(normalizedEmail)
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password."));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password.");
        }

        if (user.getStatus() != AccountStatus.ACTIVE) {
            throw new AccountInactiveException("User account is not active.");
        }

        JwtService.IssuedToken token = jwtService.issueToken(user);
        log.info("Authenticated user account id={}", user.getId());
        return new LoginResponse(
                token.accessToken(),
                "Bearer",
                token.expiresInSeconds(),
                token.expiresAt(),
                UserResponse.from(user)
        );
    }

    @Transactional(readOnly = true)
    public UserResponse getCurrentUser(AuthenticatedUser principal) {
        if (principal == null || principal.userId() == null) {
            throw new BadCredentialsException("Authentication is required.");
        }

        UserAccount user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new BadCredentialsException("Authenticated user account no longer exists."));

        if (user.getStatus() != AccountStatus.ACTIVE) {
            throw new AccountInactiveException("User account is not active.");
        }

        return UserResponse.from(user);
    }
}
