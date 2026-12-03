import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ initialize: vi.fn(), start: vi.fn(), stop: vi.fn() }));
vi.mock("~~/server/utils/hackathon-config", () => ({
    initializeHackathonConfig: mocks.initialize,
    startHackathonConfigRefresh: mocks.start,
    stopHackathonConfigRefresh: mocks.stop,
}));
vi.stubGlobal("defineNitroPlugin", (plugin: any) => plugin);
const { default: initialize } = await import("~~/server/plugins/00.hackathon-config");
describe("event cache startup lifecycle", () => {
    beforeEach(() => vi.resetAllMocks());
    it("holds startup until YAML is cached, then starts refreshes and registers shutdown", async () => {
        let ready!: () => void;
        mocks.initialize.mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    ready = resolve;
                }),
        );
        const hook = vi.fn();
        const pending = initialize({ hooks: { hook } });
        expect(mocks.initialize).toHaveBeenCalledOnce();
        expect(mocks.start).not.toHaveBeenCalled();
        ready();
        await pending;
        expect(mocks.start).toHaveBeenCalledOnce();
        expect(hook).toHaveBeenCalledWith("close", mocks.stop);
        hook.mock.calls[0]![1]();
        expect(mocks.stop).toHaveBeenCalledOnce();
    });
    it("rejects startup without validated initial YAML", async () => {
        mocks.initialize.mockRejectedValue({ statusCode: 503 });
        await expect(initialize({ hooks: { hook: vi.fn() } })).rejects.toMatchObject({
            statusCode: 503,
        });
        expect(mocks.start).not.toHaveBeenCalled();
    });
});
