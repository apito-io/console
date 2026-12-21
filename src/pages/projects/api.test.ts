import { afterEach, describe, it, expect, vi } from "vitest";
import { httpService } from "../../services/httpService";
import { queryClient } from "../../lib/queryClient";
import { normalizeProjectListResponse, switchProjectApi } from "./api";
import type { ProjectListResponse } from "../../types/project";

describe("normalizeProjectListResponse", () => {
  it("normalizes body rows", () => {
    const raw: ProjectListResponse = {
      code: 200,
      body: [
        {
          id: "1",
          name: "P",
          description: "",
          created_at: "",
          driver: { engine: "libsql" },
        },
      ] as unknown as ProjectListResponse["body"],
    };
    const out = normalizeProjectListResponse(raw);
    expect(out.body?.[0]?.db).toBe("libsql");
    expect(out.body?.[0]?.id).toBe("1");
  });
});

describe("switchProjectApi", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    queryClient.clear();
  });

  it("drops what was cached for the previous project", async () => {
    vi.spyOn(httpService, "post").mockResolvedValue({ data: { code: 200 } });
    queryClient.setQueryData(["getOnlyModelsInfo"], { projectModelsInfo: [{ name: "brand" }] });
    await switchProjectApi("p2");
    expect(queryClient.getQueryData(["getOnlyModelsInfo"])).toBeUndefined();
  });

  it("keeps the cache when the switch is refused", async () => {
    vi.spyOn(httpService, "post").mockResolvedValue({ data: { code: 403 } });
    queryClient.setQueryData(["getOnlyModelsInfo"], { projectModelsInfo: [] });
    await switchProjectApi("p2");
    expect(queryClient.getQueryData(["getOnlyModelsInfo"])).toBeDefined();
  });
});
