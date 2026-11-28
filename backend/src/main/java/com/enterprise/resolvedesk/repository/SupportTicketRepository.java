package com.enterprise.resolvedesk.repository;

import com.enterprise.resolvedesk.model.SupportTicket;
import com.enterprise.resolvedesk.model.TicketPriority;
import com.enterprise.resolvedesk.model.TicketStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {

    Optional<SupportTicket> findByTicketNumberIgnoreCase(String ticketNumber);

    Optional<SupportTicket> findTopByOrderByIdDesc();

    List<SupportTicket> findAllByOrderByCreatedAtDesc();

    @Query("""
            SELECT t FROM SupportTicket t
            WHERE (:status IS NULL OR t.status = :status)
              AND (:priority IS NULL OR t.priority = :priority)
              AND (:search IS NULL OR LOWER(t.ticketNumber) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(t.title) LIKE LOWER(CONCAT('%', :search, '%'))
                   OR LOWER(t.description) LIKE LOWER(CONCAT('%', :search, '%')))
            ORDER BY t.createdAt DESC
            """)
    List<SupportTicket> findFiltered(
            @Param("status") TicketStatus status,
            @Param("priority") TicketPriority priority,
            @Param("search") String search
    );
}
