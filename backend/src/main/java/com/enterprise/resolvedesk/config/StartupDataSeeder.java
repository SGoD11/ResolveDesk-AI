package com.enterprise.resolvedesk.config;

import com.enterprise.resolvedesk.dto.AddCommentRequest;
import com.enterprise.resolvedesk.dto.CreateTicketRequest;
import com.enterprise.resolvedesk.dto.TicketResponse;
import com.enterprise.resolvedesk.repository.KnowledgeDocumentRepository;
import com.enterprise.resolvedesk.service.KnowledgeBaseService;
import com.enterprise.resolvedesk.service.TicketService;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

import java.io.File;
import java.io.IOException;
import java.nio.file.Path;
import java.util.List;

@Component
public class StartupDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(StartupDataSeeder.class);

    private final KnowledgeBaseService knowledgeBaseService;
    private final KnowledgeDocumentRepository documentRepository;
    private final TicketService ticketService;

    @Value("${app.storage.data-dir:./data}")
    private String dataDir;

    @Value("${app.rag.seed-sample-sop:true}")
    private boolean seedSampleSop;

    public StartupDataSeeder(
            KnowledgeBaseService knowledgeBaseService,
            KnowledgeDocumentRepository documentRepository,
            TicketService ticketService
    ) {
        this.knowledgeBaseService = knowledgeBaseService;
        this.documentRepository = documentRepository;
        this.ticketService = ticketService;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedInitialTickets();
        if (seedSampleSop) {
            seedSampleSopDocument();
        }
    }

    private void seedInitialTickets() {
        if (ticketService.countTickets() > 0) {
            return;
        }
        TicketResponse seeded = ticketService.createTicket(new CreateTicketRequest(
                "Cisco AnyConnect VPN disconnects every 10 minutes",
                "User on remote Wi-Fi experiences repeated VPN session drops with Error 412 during video calls.",
                "NETWORK",
                "HIGH"
        ));
        ticketService.addComment(seeded.ticketNumber(), new AddCommentRequest(
                "Network Ops Tier-1",
                "Recommended switching to secondary gateway vpn-eu-02.corp.internal and flushing DNS cache per IT_Support_SOP.pdf."
        ));
        log.info("Seeded sample ticket {}", seeded.ticketNumber());
    }

    private void seedSampleSopDocument() {
        if (documentRepository.count() > 0) {
            log.info("Knowledge base already contains {} document(s); skipping SOP seed.", documentRepository.count());
            return;
        }
        File dir = new File(dataDir);
        if (!dir.exists()) {
            dir.mkdirs();
        }
        File sopPdf = Path.of(dataDir, "IT_Support_SOP.pdf").toFile();
        try {
            if (!sopPdf.exists()) {
                generateSampleSopPdf(sopPdf);
            }
            knowledgeBaseService.ingestFile(sopPdf, "application/pdf");
            log.info("Pre-seeded sample SOP PDF into Knowledge Base: {}", sopPdf.getAbsolutePath());
        } catch (Exception ex) {
            log.warn("Could not seed sample SOP PDF (Ollama may still be warming up): {}", ex.getMessage());
        }
    }

    private void generateSampleSopPdf(File targetFile) throws IOException {
        List<List<String>> pages = List.of(
                List.of(
                        "ENTERPRISE IT SUPPORT SOP (IT_Support_SOP.pdf)",
                        "1. VPN TROUBLESHOOTING (Error 412 / Frequent Drops):",
                        "- Disable Wi-Fi power saving and flush DNS (Windows: ipconfig /flushdns | Linux: sudo resolvectl flush-caches).",
                        "- Switch gateway from vpn-us-east.corp.internal to vpn-eu-02.corp.internal; approve MFA within 30s.",
                        "- If disconnects persist >30 min, create a HIGH priority NETWORK ticket."
                ),
                List.of(
                        "2. OUTLOOK SYNC & MAIL PROFILE ISSUES:",
                        "- Toggle Cached Exchange Mode OFF/ON in Account Settings.",
                        "- Rebuild OST cache in %LOCALAPPDATA%\\Microsoft\\Outlook, run 'outlook.exe /resetnavpane', and clear ADAL credentials.",
                        "- If OST rebuild fails twice, create a MEDIUM priority EMAIL ticket."
                ),
                List.of(
                        "3. PASSWORD RESET, AD LOCKOUT & HARDWARE SLA:",
                        "- Self-service reset: https://id.corp.internal/reset (min 14 chars). AD lockout auto-clears after 15 min (5 failed tries).",
                        "- Lost MFA device: issue 60-min Temporary Access Pass (TAP). Never reset admin credentials in chat (CRITICAL).",
                        "- Hardware failure (cracked screen, battery, SSD): create HIGH/CRITICAL HARDWARE ticket. SLA: P1=15m, P2=2h, P3=8h."
                )
        );

        try (PDDocument doc = new PDDocument()) {
            PDType1Font titleFont = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font bodyFont = new PDType1Font(Standard14Fonts.FontName.HELVETICA);

            for (List<String> lines : pages) {
                PDPage page = new PDPage(PDRectangle.LETTER);
                doc.addPage(page);
                try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                    float y = 740f;
                    for (int i = 0; i < lines.size(); i++) {
                        String line = lines.get(i);
                        boolean isHeading = !line.isEmpty() && (i == 0 || Character.isDigit(line.charAt(0)) || line.startsWith("SLA "));
                        cs.beginText();
                        cs.setFont(isHeading ? titleFont : bodyFont, isHeading ? 11f : 10f);
                        cs.newLineAtOffset(48f, y);
                        cs.showText(line);
                        cs.endText();
                        y -= 20f;
                    }
                }
            }
            doc.save(targetFile);
        }
    }
}
