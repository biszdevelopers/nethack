import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { runPrebuildSteps, shouldRunPrebuild } from "../../scripts/prebuild.mjs";

describe("prebuild launcher", () => {
    it("recognizes direct execution without running when imported by Vitest", () => {
        const scriptPath = resolve(import.meta.dirname, "../../scripts/prebuild.mjs");
        const moduleUrl = pathToFileURL(scriptPath).href;

        expect(shouldRunPrebuild(scriptPath, moduleUrl)).toBe(true);
        expect(shouldRunPrebuild(undefined, moduleUrl)).toBe(false);
        expect(shouldRunPrebuild(`${scriptPath}.test`, moduleUrl)).toBe(false);
    });

    it("launches the icon generator through node without a shell", () => {
        const spawn = vi.fn(() => ({ status: 0, error: undefined }));

        runPrebuildSteps({ root: "C:/workspace", spawn });

        expect(spawn).toHaveBeenNthCalledWith(
            1,
            process.execPath,
            [resolve("C:/workspace", "scripts/generate-icon-server-bundle.mjs")],
            expect.objectContaining({ cwd: "C:/workspace", shell: false }),
        );
    });

    it("propagates spawn errors and nonzero command exits", () => {
        const spawnError = new Error("Node could not start");
        const spawnFailure = vi.fn(() => ({ status: null, error: spawnError }));
        expect(() => runPrebuildSteps({ spawn: spawnFailure })).toThrow(spawnError);

        const commandFailure = vi.fn(() => ({ status: 1, error: undefined }));
        expect(() => runPrebuildSteps({ spawn: commandFailure })).toThrow(
            "Server icon bundle generation failed with exit code 1.",
        );
    });

    it("runs the steps when the module is executed directly", async () => {
        const spawn = vi.fn(() => ({ status: 0, error: undefined }));
        const scriptPath = resolve(import.meta.dirname, "../../scripts/prebuild.mjs");
        const originalArgvEntry = process.argv[1];

        vi.doMock("node:child_process", () => ({ spawnSync: spawn }));
        process.argv[1] = scriptPath;
        vi.resetModules();
        try {
            await import("../../scripts/prebuild.mjs");
        } finally {
            process.argv[1] = originalArgvEntry;
            vi.doUnmock("node:child_process");
        }

        expect(spawn).toHaveBeenCalledTimes(1);
    });
});
