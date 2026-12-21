import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  MODEL_DOCUMENT_COUNTS_KEY,
  invalidateContentQueries,
  invalidateContentRows,
} from "./schemaCache";

const countsKey = [...MODEL_DOCUMENT_COUNTS_KEY, { projectId: "p1" }, { models: ["users"] }];

function clientWithCounts() {
  const qc = new QueryClient();
  qc.setQueryData(countsKey, { modelDocumentCounts: [{ model: "users", count: 3 }] });
  return qc;
}

describe("document count cache", () => {
  it("survives an edit", async () => {
    const qc = clientWithCounts();
    await invalidateContentRows(qc);
    expect(qc.getQueryState(countsKey)?.isInvalidated).toBe(false);
  });

  it("is dropped after an insert or delete", async () => {
    const qc = clientWithCounts();
    await invalidateContentQueries(qc);
    expect(qc.getQueryState(countsKey)?.isInvalidated).toBe(true);
  });
});
