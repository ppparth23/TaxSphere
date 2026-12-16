package com.taxsphere.error;

import com.taxsphere.security.AuthenticatedUser;
import com.taxsphere.security.JwtAuthenticationFilter;
import com.taxsphere.security.JwtService;
import com.taxsphere.security.SecurityConfig;
import com.taxsphere.security.SecurityProblemHandlers;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers = GlobalExceptionHandlerTest.TestErrorController.class)
@Import({
        GlobalExceptionHandler.class,
        GlobalExceptionHandlerTest.TestErrorController.class,
        SecurityConfig.class,
        JwtAuthenticationFilter.class,
        SecurityProblemHandlers.class,
        JwtService.class
})
@TestPropertySource(properties = {
        "taxsphere.security.jwt.secret=test-only-hmac-sha256-key-with-sufficient-length-and-entropy-0123456789"
})
class GlobalExceptionHandlerTest {

    @Autowired
    private MockMvc mockMvc;

    private Authentication testAuth() {
        return new UsernamePasswordAuthenticationToken(
                new AuthenticatedUser(UUID.randomUUID(), "tester@example.com"),
                null,
                List.of()
        );
    }

    @RestController
    @RequestMapping("/api/v1/test-errors")
    static class TestErrorController {

        record SamplePayload(@NotBlank(message = "name is required") String name) {
        }

        @PostMapping("/validate")
        String validate(@RequestBody @Valid SamplePayload payload) {
            return payload.name();
        }

        @GetMapping("/param")
        String requireParam(@RequestParam String code) {
            return code;
        }

        @GetMapping("/boom")
        String boom() {
            throw new IllegalStateException("sensitive internal detail");
        }
    }

    @Test
    void protectsNonPublicRoutesByDefault() throws Exception {
        mockMvc.perform(get("/api/v1/test-errors/param").queryParam("code", "ok"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
    }

    @Test
    void returnsStructuredValidationError() throws Exception {
        mockMvc.perform(post("/api/v1/test-errors/validate")
                        .with(authentication(testAuth()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.path").value("/api/v1/test-errors/validate"))
                .andExpect(jsonPath("$.details[0].field").value("name"))
                .andExpect(jsonPath("$.details[0].message").value("name is required"));
    }

    @Test
    void returnsStructuredMalformedJsonError() throws Exception {
        mockMvc.perform(post("/api/v1/test-errors/validate")
                        .with(authentication(testAuth()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{bad-json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("MALFORMED_JSON"));
    }

    @Test
    void returnsStructuredMissingParamError() throws Exception {
        mockMvc.perform(get("/api/v1/test-errors/param")
                        .with(authentication(testAuth())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("MISSING_PARAMETER"));
    }

    @Test
    void returnsStructuredNotFoundError() throws Exception {
        mockMvc.perform(get("/api/v1/does-not-exist")
                        .with(authentication(testAuth())))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("NOT_FOUND"));
    }

    @Test
    void sanitizesUnexpectedInternalErrors() throws Exception {
        mockMvc.perform(get("/api/v1/test-errors/boom")
                        .with(authentication(testAuth())))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.error").value("INTERNAL_ERROR"))
                .andExpect(jsonPath("$.message").value("An unexpected internal error occurred."));
    }
}
