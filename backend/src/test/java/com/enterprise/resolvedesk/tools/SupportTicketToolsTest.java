package com.enterprise.resolvedesk.tools;

import com.enterprise.resolvedesk.dto.CreateTicketRequest;
import com.enterprise.resolvedesk.dto.TicketResponse;
import com.enterprise.resolvedesk.exception.ResourceNotFoundException;
import com.enterprise.resolvedesk.model.TicketCategory;
import com.enterprise.resolvedesk.model.TicketPriority;
import com.enterprise.resolvedesk.model.TicketStatus;
import com.enterprise.resolvedesk.service.TicketService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SupportTicketToolsTest {

    @Mock
    private TicketService ticketService;

    private SupportTicketTools tools;

    @BeforeEach
    void setUp() {
        tools = new SupportTicketTools(ticketService);
    }

    @Test
    void createSupportTicket_returnsStructuredConfirmationWithTicketId() {
        TicketResponse created = new TicketResponse(
                10L,
                "INC-1002",
                "Laptop battery swelling",
                "Battery bulging on ThinkPad T14",
                TicketCategory.HARDWARE,
                TicketPriority.HIGH,
                TicketStatus.OPEN,
                null,
                List.of(),
                Instant.now(),
                Instant.now()
        );
        when(ticketService.createTicket(any(CreateTicketRequest.class))).thenReturn(created);

        String result = tools.createSupportTicket(
                "Laptop battery swelling",
                "Battery bulging on ThinkPad T14",
                "HARDWARE",
                "HIGH"
        );

        ArgumentCaptor<CreateTicketRequest> captor = ArgumentCaptor.forClass(CreateTicketRequest.class);
        verify(ticketService).createTicket(captor.capture());
        assertThat(captor.getValue().title()).isEqualTo("Laptop battery swelling");
        assertThat(result).contains("INC-1002");
        assertThat(result).contains("OPEN");
        assertThat(result).contains("HIGH");
    }

    @Test
    void createSupportTicket_usesFallbackTitleWhenBlank() {
        TicketResponse created = new TicketResponse(
                11L,
                "INC-1003",
                "IT Support Request",
                "IT Support Request",
                TicketCategory.OTHER,
                TicketPriority.MEDIUM,
                TicketStatus.OPEN,
                null,
                List.of(),
                Instant.now(),
                Instant.now()
        );
        when(ticketService.createTicket(any(CreateTicketRequest.class))).thenReturn(created);

        String result = tools.createSupportTicket("  ", "", "OTHER", "MEDIUM");

        ArgumentCaptor<CreateTicketRequest> captor = ArgumentCaptor.forClass(CreateTicketRequest.class);
        verify(ticketService).createTicket(captor.capture());
        assertThat(captor.getValue().title()).isEqualTo("IT Support Request");
        assertThat(result).contains("INC-1003");
    }

    @Test
    void checkTicketStatus_returnsLiveTicketSummary() {
        TicketResponse existing = new TicketResponse(
                1L,
                "INC-1001",
                "VPN Error 412",
                "Disconnects every 10 mins",
                TicketCategory.NETWORK,
                TicketPriority.HIGH,
                TicketStatus.IN_PROGRESS,
                "Investigating gateway logs",
                List.of(),
                Instant.now(),
                Instant.now()
        );
        when(ticketService.getTicket("INC-1001")).thenReturn(existing);

        String result = tools.checkTicketStatus("INC-1001");

        assertThat(result).contains("INC-1001");
        assertThat(result).contains("IN_PROGRESS");
        assertThat(result).contains("HIGH");
        assertThat(result).contains("Investigating gateway logs");
    }

    @Test
    void checkTicketStatus_returnsFriendlyNotFoundMessage() {
        when(ticketService.getTicket("INC-9999")).thenThrow(new ResourceNotFoundException("Ticket not found: INC-9999"));

        String result = tools.checkTicketStatus("INC-9999");

        assertThat(result).contains("Ticket not found: INC-9999");
    }

    @Test
    void escalateTicket_returnsEscalationConfirmation() {
        TicketResponse escalated = new TicketResponse(
                1L,
                "INC-1001",
                "VPN Error 412",
                "Disconnects every 10 mins",
                TicketCategory.NETWORK,
                TicketPriority.CRITICAL,
                TicketStatus.OPEN,
                "[ESCALATED TO CRITICAL] Production outage",
                List.of(),
                Instant.now(),
                Instant.now()
        );
        when(ticketService.escalateTicket("INC-1001", "Production outage")).thenReturn(escalated);

        String result = tools.escalateTicket("INC-1001", "Production outage");

        assertThat(result).contains("INC-1001");
        assertThat(result).contains("CRITICAL");
        assertThat(result).contains("Production outage");
    }

    @Test
    void escalateTicket_handlesMissingTicketGracefully() {
        when(ticketService.escalateTicket("INC-404", "Urgent")).thenThrow(new ResourceNotFoundException("Not found"));

        String result = tools.escalateTicket("INC-404", "Urgent");

        assertThat(result).contains("Cannot escalate ticket");
        assertThat(result).contains("INC-404");
    }
}
