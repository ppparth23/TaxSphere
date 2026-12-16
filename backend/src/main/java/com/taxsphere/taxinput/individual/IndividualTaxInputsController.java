package com.taxsphere.taxinput.individual;

import com.taxsphere.security.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/tax-inputs/individual")
public class IndividualTaxInputsController {

    private final IndividualTaxInputsService service;

    public IndividualTaxInputsController(IndividualTaxInputsService service) {
        this.service = service;
    }

    @GetMapping("/salary")
    public ResponseEntity<SalaryStructureResponse> getSalary(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam String financialYear) {
        return ResponseEntity.ok(service.getSalary(principal, financialYear));
    }

    @PutMapping("/salary")
    public ResponseEntity<SalaryStructureResponse> upsertSalary(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid SalaryStructureRequest request) {
        return ResponseEntity.ok(service.upsertSalary(principal, request));
    }

    @GetMapping("/deductions")
    public ResponseEntity<TaxDeductionsResponse> getDeductions(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestParam String financialYear) {
        return ResponseEntity.ok(service.getDeductions(principal, financialYear));
    }

    @PutMapping("/deductions")
    public ResponseEntity<TaxDeductionsResponse> upsertDeductions(
            @AuthenticationPrincipal AuthenticatedUser principal,
            @RequestBody @Valid TaxDeductionsRequest request) {
        return ResponseEntity.ok(service.upsertDeductions(principal, request));
    }
}
