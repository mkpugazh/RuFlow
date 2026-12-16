package com.ruflow.account_service.controller;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/audit")
public class AuditController {

    public record AuditLogEntry(
            String id,
            String timestamp,
            String actor,
            String service,
            String action,
            String correlationId,
            String idempotencyKey,
            int statusCode,
            String outcome
    ) {}

    public record AuditSession(
            String id,
            String device,
            String ipAddress,
            String lastActive,
            boolean mfaVerified,
            boolean current
    ) {}

    public record AppendAuditLogRequest(
            String actor,
            String service,
            String action,
            String correlationId,
            String idempotencyKey,
            Integer statusCode,
            String outcome
    ) {}

    private final List<AuditLogEntry> logs = new java.util.concurrent.CopyOnWriteArrayList<>(List.of(
            new AuditLogEntry(
                    "aud_1001",
                    "2026-11-19T14:02:11Z",
                    "alex.morgan@ruflow.io",
                    "TRANSFER-SVC",
                    "CREATE_TRANSFER",
                    "corr-8819204-a81",
                    "7c9e6679-7425-40de-944b-e07fc119",
                    201,
                    "SUCCESS"
            ),
            new AuditLogEntry(
                    "aud_1002",
                    "2026-11-19T13:45:00Z",
                    "alex.morgan@ruflow.io",
                    "CARD-SVC",
                    "TOGGLE_FREEZE",
                    "corr-8819112-b02",
                    "crd_1044",
                    200,
                    "SUCCESS"
            ),
            new AuditLogEntry(
                    "aud_1003",
                    "2026-11-18T18:12:04Z",
                    "gateway-router",
                    "ACCOUNT-SVC",
                    "LEDGER_POST",
                    "corr-8818900-c09",
                    "ldg_98411",
                    200,
                    "SUCCESS"
            )
    ));

    private final List<AuditSession> sessions = new java.util.concurrent.CopyOnWriteArrayList<>(List.of(
            new AuditSession(
                    "sess_901",
                    "Windows Workstation (MK_LOQ)",
                    "192.168.1.24",
                    "Active now",
                    true,
                    true
            ),
            new AuditSession(
                    "sess_902",
                    "Mobile Authenticator Session",
                    "192.168.1.48",
                    "2h ago",
                    true,
                    false
            )
    ));

    @GetMapping("/logs")
    @SuppressWarnings("HttpHeaderInspection")
    public Map<String, Object> getAuditLogs(
            @RequestParam(name = "service", defaultValue = "ALL") String service,
            @RequestHeader(name = "X-Correlation-Id", required = false) String correlationId
    ) {
        String normalizedService = service == null ? "ALL" : service.trim().toUpperCase();
        List<AuditLogEntry> filteredLogs = "ALL".equals(normalizedService)
                ? List.copyOf(logs)
                : logs.stream()
                .filter(entry -> normalizedService.equalsIgnoreCase(entry.service()))
                .toList();

        return Map.of(
                "correlationId", (correlationId == null || correlationId.isBlank())
                        ? "corr-" + UUID.randomUUID()
                        : correlationId.trim(),
                "logs", filteredLogs,
                "sessions", List.copyOf(sessions)
        );
    }

    @PostMapping("/logs")
    @ResponseStatus(HttpStatus.CREATED)
    @SuppressWarnings("HttpHeaderInspection")
    public AuditLogEntry appendAuditLog(
            @RequestBody AppendAuditLogRequest request,
            @RequestHeader(name = "X-Operator-Email", required = false) String operatorEmail,
            @RequestHeader(name = "X-Correlation-Id", required = false) String correlationId,
            @RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey
    ) {
        String actor = (request.actor() != null && !request.actor().isBlank())
                ? request.actor().trim()
                : ((operatorEmail != null && !operatorEmail.isBlank())
                ? operatorEmail.trim()
                : "alex.morgan@ruflow.io");

        String corrId = (request.correlationId() != null && !request.correlationId().isBlank())
                ? request.correlationId().trim()
                : ((correlationId != null && !correlationId.isBlank())
                ? correlationId.trim()
                : "corr-" + UUID.randomUUID());

        String idemKey = (request.idempotencyKey() != null && !request.idempotencyKey().isBlank())
                ? request.idempotencyKey().trim()
                : ((idempotencyKey != null && !idempotencyKey.isBlank())
                ? idempotencyKey.trim()
                : "aud_idem_" + UUID.randomUUID().toString().substring(0, 8));

        AuditLogEntry created = new AuditLogEntry(
                "aud_" + UUID.randomUUID().toString().substring(0, 8),
                Instant.now().toString(),
                actor,
                request.service() != null && !request.service().isBlank()
                        ? request.service().trim().toUpperCase()
                        : "ACCOUNT-SVC",
                request.action() != null && !request.action().isBlank()
                        ? request.action().trim().toUpperCase()
                        : "AUDIT_EVENT",
                corrId,
                idemKey,
                request.statusCode() != null ? request.statusCode() : 200,
                request.outcome() != null && !request.outcome().isBlank()
                        ? request.outcome().trim().toUpperCase()
                        : "SUCCESS"
        );

        logs.add(0, created);
        return created;
    }

    @PostMapping("/sessions/{sessionId}/revoke")
    public List<AuditSession> revokeSession(@PathVariable String sessionId) {
        sessions.removeIf(s -> s.id().equals(sessionId) && !s.current());
        return List.copyOf(sessions);
    }
}