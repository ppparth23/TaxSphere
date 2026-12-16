package com.taxsphere.security;

import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Extracts and verifies Bearer JWT access tokens without logging token contents.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    static final String ATTR_AUTH_ERROR_CODE = "taxsphere.auth.errorCode";
    static final String ATTR_AUTH_ERROR_MESSAGE = "taxsphere.auth.errorMessage";

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;

    public JwtAuthenticationFilter(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            String token = header.substring(BEARER_PREFIX.length()).trim();
            if (token.isEmpty()) {
                SecurityContextHolder.clearContext();
                request.setAttribute(ATTR_AUTH_ERROR_CODE, "INVALID_TOKEN");
                request.setAttribute(ATTR_AUTH_ERROR_MESSAGE, "Bearer token must not be blank.");
            } else {
                try {
                    AuthenticatedUser principal = jwtService.parseAndVerify(token);
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(principal, null, List.of());
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                } catch (ExpiredJwtException ex) {
                    SecurityContextHolder.clearContext();
                    request.setAttribute(ATTR_AUTH_ERROR_CODE, "TOKEN_EXPIRED");
                    request.setAttribute(ATTR_AUTH_ERROR_MESSAGE, "Authentication token has expired.");
                } catch (JwtException | IllegalArgumentException ex) {
                    SecurityContextHolder.clearContext();
                    request.setAttribute(ATTR_AUTH_ERROR_CODE, "INVALID_TOKEN");
                    request.setAttribute(ATTR_AUTH_ERROR_MESSAGE, "Invalid authentication token.");
                }
            }
        }

        filterChain.doFilter(request, response);
    }
}
