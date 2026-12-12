package com.reunivo.admin.dto;

import java.util.List;

/** One person on the Team page. generated / inUse are totals over their batches (0 for non-admins). */
public record Member(String id, String name, String email, String mobile, String role, boolean superAdmin, boolean canGenerate,
                     long generated, long inUse, List<Batch> batches) {
}
