package com.taxsphere.taxinput.corporate;

import com.taxsphere.finance.PagedResponse;
import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/organizations/{organizationId}/tax-inputs")
public class CorporateTaxInputsController {

    private final CorporateTaxInputsService service;

    public CorporateTaxInputsController(CorporateTaxInputsService service) {
        this.service = service;
    }

    @GetMapping("/summary")
    public ResponseEntity<CorporateTaxSummaryResponse> getSummary(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestParam String financialYear) {
        return ResponseEntity.ok(service.getSummary(principal, organizationId, financialYear));
    }

    @PutMapping("/summary")
    public ResponseEntity<CorporateTaxSummaryResponse> upsertSummary(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestBody @Valid CorporateTaxSummaryRequest request) {
        return ResponseEntity.ok(service.upsertSummary(principal, organizationId, request));
    }

    @GetMapping("/departments")
    public ResponseEntity<PagedResponse<CorporatePayrollDepartmentResponse>> listDepartments(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestParam String financialYear,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(service.listDepartments(principal, organizationId, financialYear, page, size));
    }

    @PostMapping("/departments")
    public ResponseEntity<CorporatePayrollDepartmentResponse> createDepartment(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestBody @Valid CorporatePayrollDepartmentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createDepartment(principal, organizationId, request));
    }

    @PutMapping("/departments/{departmentId}")
    public ResponseEntity<CorporatePayrollDepartmentResponse> updateDepartment(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @PathVariable UUID departmentId,
            @RequestBody @Valid CorporatePayrollDepartmentRequest request) {
        return ResponseEntity.ok(service.updateDepartment(principal, organizationId, departmentId, request));
    }

    @DeleteMapping("/departments/{departmentId}")
    public ResponseEntity<Void> deleteDepartment(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @PathVariable UUID departmentId) {
        service.deleteDepartment(principal, organizationId, departmentId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/gst-quarters")
    public ResponseEntity<List<CorporateGstQuarterResponse>> listGstQuarters(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestParam String financialYear) {
        return ResponseEntity.ok(service.listGstQuarters(principal, organizationId, financialYear));
    }

    @PutMapping("/gst-quarters")
    public ResponseEntity<CorporateGstQuarterResponse> upsertGstQuarter(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @PathVariable UUID organizationId,
            @RequestBody @Valid CorporateGstQuarterRequest request) {
        return ResponseEntity.ok(service.upsertGstQuarter(principal, organizationId, request));
    }
}
