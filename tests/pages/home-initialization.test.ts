import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "@vue/compiler-sfc";
import { computed, ref } from "vue";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../../app/pages/index.vue"), "utf8");
const script = parse(source).descriptor.scriptSetup!.content;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

describe("home page initialization", () => {
    it("can evaluate the reactive title immediately and after event data changes", async () => {
        const data = ref({ event_title: "Current event" });
        let title: (() => string) | undefined;
        const setup = new AsyncFunction(
            "useHead",
            "useApiFetch",
            "computed",
            "createError",
            "WEBSITE_NAME",
            script,
        );

        await setup(
            (head: { title: () => string }) => {
                title = head.title;
                // Client head registration evaluates getters during setup.
                expect(title()).toBe("Current event");
            },
            async () => ({ data, error: ref(null) }),
            computed,
            (error: unknown) => error,
            "nethack",
        );
        expect(title).toBeDefined();
        data.value.event_title = "Updated event";
        expect(title!()).toBe("Updated event");
    });
});
