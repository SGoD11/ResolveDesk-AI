package com.enterprise.resolvedesk.service;

import com.enterprise.resolvedesk.dto.AddCommentRequest;
import com.enterprise.resolvedesk.dto.CreateTicketRequest;
import com.enterprise.resolvedesk.dto.TicketResponse;
import com.enterprise.resolvedesk.dto.UpdateTicketStatusRequest;
import com.enterprise.resolvedesk.exception.ResourceNotFoundException;
import com.enterprise.resolvedesk.model.SupportTicket;
import com.enterprise.resolvedesk.model.TicketCategory;
import com.enterprise.resolvedesk.model.TicketPriority;
import com.enterprise.resolvedesk.model.TicketStatus;
import com.enterprise.resolvedesk.repository.SupportTicketRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TicketServiceTest {

    @Mock
    private SupportTicketRepository ticketRepository;

    private TicketService ticketService;

    @BeforeEach
    void setUp() {
        ticketService = new TicketService(ticketRepository);
    }

    @Test
    void initializeSequence_continuesAfterExistingMaxTicketNumber() {
        SupportTicket existing = buildTicket(1L, "INC-1005", "VPN Failure", TicketCategory.NETWORK, TicketPriority.HIGH, TicketStatus.OPEN);
        when(ticketRepository.findAll()).thenReturn(List.of(existing));
        when(ticketRepository.findByTicketNumberIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(ticketRepository.save(any(SupportTicket.class))).thenAnswer(inv -> {
            SupportTicket t = inv.getArgument(0);
            t.setId(2L);
            t.setCreatedAt(Instant.now());
            t.setUpdatedAt(Instant.now());
            return t;
        });

        ticketService.initializeSequence();
        TicketResponse created = ticketService.createTicket(
                new CreateTicketRequest("Laptop screen flickering", "Display flickers intermittently", "laptop hardware", "urgent")
        );

        assertThat(created.ticketNumber()).isEqualTo("INC-1006");
        assertThat(created.category()).isEqualTo(TicketCategory.HARDWARE);
        assertThat(created.priority()).isEqualTo(TicketPriority.CRITICAL);
        assertThat(created.status()).isEqualTo(TicketStatus.OPEN);
    }

    @Test
    void createTicket_generatesInc1001WhenEmpty() {
        when(ticketRepository.findByTicketNumberIgnoreCase("INC-1001")).thenReturn(Optional.empty());
        when(ticketRepository.save(any(SupportTicket.class))).thenAnswer(inv -> {
            SupportTicket t = inv.getArgument(0);
            t.setId(1L);
            t.setCreatedAt(Instant.now());
            t.setUpdatedAt(Instant.now());
            return t;
        });

        TicketResponse response = ticketService.createTicket(
                new CreateTicketRequest("Outlook sync stuck", "Inbox stuck on Updating", "outlook", "high")
        );

        assertThat(response.ticketNumber()).isEqualTo("INC-1001");
        assertThat(response.category()).isEqualTo(TicketCategory.EMAIL);
        assertThat(response.priority()).isEqualTo(TicketPriority.HIGH);
        assertThat(response.status()).isEqualTo(TicketStatus.OPEN);
    }

    @Test
    void getTicket_throwsResourceNotFoundWhenMissing() {
        when(ticketRepository.findByTicketNumberIgnoreCase("INC-9999")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> ticketService.getTicket("INC-9999"))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("INC-9999");
    }

    @Test
    void updateStatus_updatesStatusAndNotes() {
        SupportTicket existing = buildTicket(1L, "INC-1001", "VPN Drop", TicketCategory.NETWORK, TicketPriority.HIGH, TicketStatus.OPEN);
        when(ticketRepository.findByTicketNumberIgnoreCase("INC-1001")).thenReturn(Optional.of(existing));
        when(ticketRepository.save(any(SupportTicket.class))).thenAnswer(inv -> inv.getArgument(0));

        TicketResponse updated = ticketService.updateStatus(
                "INC-1001",
                new UpdateTicketStatusRequest(TicketStatus.RESOLVED, "Switched gateway to vpn-eu-02")
        );

        assertThat(updated.status()).isEqualTo(TicketStatus.RESOLVED);
        assertThat(updated.resolutionNotes()).isEqualTo("Switched gateway to vpn-eu-02");
        verify(ticketRepository).save(existing);
    }

    @Test
    void escalateTicket_setsCriticalPriorityAndAddsComment() {
        SupportTicket existing = buildTicket(1L, "INC-1002", "AD Lockout", TicketCategory.ACCESS, TicketPriority.MEDIUM, TicketStatus.OPEN);
        when(ticketRepository.findByTicketNumberIgnoreCase("INC-1002")).thenReturn(Optional.of(existing));
        when(ticketRepository.save(any(SupportTicket.class))).thenAnswer(inv -> inv.getArgument(0));

        TicketResponse escalated = ticketService.escalateTicket("INC-1002", "VP unable to access payroll portal");

        assertThat(escalated.priority()).isEqualTo(TicketPriority.CRITICAL);
        assertThat(escalated.resolutionNotes()).contains("ESCALATED TO CRITICAL");
        assertThat(escalated.resolutionNotes()).contains("VP unable to access payroll portal");
        assertThat(escalated.comments()).hasSize(1);
        assertThat(escalated.comments().get(0).author()).isEqualTo("ResolveDesk AI Escalation");
    }

    @Test
    void addComment_assignsDefaultAuthorWhenBlank() {
        SupportTicket existing = buildTicket(1L, "INC-1001", "VPN Drop", TicketCategory.NETWORK, TicketPriority.HIGH, TicketStatus.OPEN);
        when(ticketRepository.findByTicketNumberIgnoreCase("INC-1001")).thenReturn(Optional.of(existing));
        when(ticketRepository.save(any(SupportTicket.class))).thenAnswer(inv -> inv.getArgument(0));

        TicketResponse updated = ticketService.addComment("INC-1001", new AddCommentRequest("  ", "Flushed DNS cache"));

        assertThat(updated.comments()).hasSize(1);
        assertThat(updated.comments().get(0).author()).isEqualTo("IT Support Agent");
        assertThat(updated.comments().get(0).content()).isEqualTo("Flushed DNS cache");
    }

    private SupportTicket buildTicket(
            Long id,
            String ticketNumber,
            String title,
            TicketCategory category,
            TicketPriority priority,
            TicketStatus status
    ) {
        SupportTicket ticket = new SupportTicket();
        ticket.setId(id);
        ticket.setTicketNumber(ticketNumber);
        ticket.setTitle(title);
        ticket.setDescription(title + " description");
        ticket.setCategory(category);
        ticket.setPriority(priority);
        ticket.setStatus(status);
        ticket.setCreatedAt(Instant.now());
        ticket.setUpdatedAt(Instant.now());
        return ticket;
    }
}
