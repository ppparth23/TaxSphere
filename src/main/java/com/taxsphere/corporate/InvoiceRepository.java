package com.taxsphere.corporate;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Set;

public interface InvoiceRepository extends JpaRepository<InvoiceRecord, Long> {

    List<InvoiceRecord> findByCompanyId(String companyId);

    Page<InvoiceRecord> findByCompanyId(String companyId, Pageable pageable);

    @Query("SELECT CONCAT(i.companyId, '|', COALESCE(i.vendorGstin, ''), '|', i.invoiceNumber, '|', i.financialYear) " +
           "FROM InvoiceRecord i WHERE i.companyId = :companyId")
    Set<String> findCompositeKeysByCompanyId(@Param("companyId") String companyId);

    @Query("SELECT i.payloadHash FROM InvoiceRecord i WHERE i.companyId = :companyId")
    Set<String> findPayloadHashesByCompanyId(@Param("companyId") String companyId);
}
