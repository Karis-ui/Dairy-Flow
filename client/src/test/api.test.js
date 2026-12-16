import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, loginRequest, setAccessToken } from "../api/client.js";

const response = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => ({ success: status < 400, data }),
});

describe("DairyFlow API client", () => {
  afterEach(() => {
    setAccessToken(null);
    vi.unstubAllGlobals();
  });

  it("sends credentials to the API and attaches the access token to protected calls", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ accessToken: "access-token", user: { role: "admin" } }))
      .mockResolvedValueOnce(response([{ code: "LOT-261216-0001" }]));
    vi.stubGlobal("fetch", fetchMock);

    await loginRequest("admin@example.test", "password");
    const data = await apiRequest("/collections");

    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/auth/login");
    expect(fetchMock.mock.calls[0][1].credentials).toBe("include");
    expect(fetchMock.mock.calls[0][1].headers.get("X-Requested-With")).toBe("dairytrace");
    expect(fetchMock.mock.calls[1][1].headers.get("Authorization")).toBe("Bearer access-token");
    expect(data[0].code).toBe("LOT-261216-0001");
  });

  it("preserves null API data so views can use their local sample fallback", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(null)));

    await expect(apiRequest("/dashboard/summary")).resolves.toBeNull();
  });
});
