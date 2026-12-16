import { beforeEach, describe, expect, it, vi } from "vitest";

const httpsCallable = vi.fn();
const httpsCallableFromURL = vi.fn();
vi.mock("firebase/functions", () => ({ httpsCallable, httpsCallableFromURL }));
vi.mock("firebase/storage", () => ({ getDownloadURL: vi.fn(), ref: vi.fn(), uploadBytes: vi.fn() }));

const { createBackend } = await import("../src/utils/backend");

const deps = { functions: {} as never, storage: {} as never, auth: {} as never };

describe("createBackend().callable : délai d'attente du navigateur", () => {
  beforeEach(() => vi.clearAllMocks());

  it("transmet le délai demandé aux Cloud Functions", () => {
    createBackend(deps).callable("confirmAndStoreBulletins", { timeout: 310_000 });
    expect(httpsCallable).toHaveBeenCalledWith(deps.functions, "confirmAndStoreBulletins", { timeout: 310_000 });
  });

  it("transmet le délai demandé au serveur autonome", () => {
    createBackend({ ...deps, apiUrl: "https://api.example.test/" }).callable("confirmAndStoreBulletins", { timeout: 310_000 });
    expect(httpsCallableFromURL).toHaveBeenCalledWith(
      deps.functions,
      "https://api.example.test/call/confirmAndStoreBulletins",
      { timeout: 310_000 }
    );
  });
});
