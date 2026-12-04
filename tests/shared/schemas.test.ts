import { describe, it, expect } from "vitest";
import {
    GetTeamsQuery,
    CreateTeamRequest,
    UpdateTeamRequest,
    SubmitTeamRequest,
    AddTeamMemberRequest,
    TeamIdParams,
    UserIdParams,
    TeamUserParams,
    BasisEmail,
    TeamName,
    ProjectName,
    ProjectDescription,
    ProjectUrl,
    BooleanString,
    PositiveIntParam,
    MAX_PROJECT_SOURCE_LENGTH,
} from "~~/shared/schemas";

describe("CreateTeamRequest", () => {
    it("accepts a valid team name", () => {
        expect(() => CreateTeamRequest.parse({ name: "My Team" })).not.toThrow();
    });

    it("accepts a 2-character name", () => {
        expect(() => CreateTeamRequest.parse({ name: "AB" })).not.toThrow();
    });

    it("accepts a 30-character name", () => {
        expect(() => CreateTeamRequest.parse({ name: "A".repeat(30) })).not.toThrow();
    });

    it("rejects a name shorter than 2 characters", () => {
        expect(() => CreateTeamRequest.parse({ name: "A" })).toThrow();
    });

    it("rejects a name longer than 30 characters", () => {
        expect(() => CreateTeamRequest.parse({ name: "A".repeat(31) })).toThrow();
    });

    it("rejects an empty name", () => {
        expect(() => CreateTeamRequest.parse({ name: "" })).toThrow();
    });
});

describe("UpdateTeamRequest", () => {
    it("accepts a valid name update", () => {
        expect(() => UpdateTeamRequest.parse({ name: "New Name" })).not.toThrow();
    });

    it("accepts a valid pathway update", () => {
        expect(() => UpdateTeamRequest.parse({ pathway: "junior" })).not.toThrow();
        expect(() => UpdateTeamRequest.parse({ pathway: "senior" })).not.toThrow();
    });

    it("accepts an empty object", () => {
        expect(() => UpdateTeamRequest.parse({})).not.toThrow();
    });

    it("accepts a configurable track key and rejects malformed track keys", () => {
        expect(() => UpdateTeamRequest.parse({ pathway: "intermediate" })).not.toThrow();
        expect(() => UpdateTeamRequest.parse({ pathway: "Bad Track" })).toThrow();
    });

    it("accepts a valid project update", () => {
        expect(() =>
            UpdateTeamRequest.parse({
                project: {
                    name: "My Project",
                    description: "A description",
                    demo_url: "https://example.com",
                    repo_url: "https://github.com/user/repo",
                },
            }),
        ).not.toThrow();
    });

    it("transforms an empty string URL to null", () => {
        const result = UpdateTeamRequest.parse({
            project: {
                demo_url: "",
                repo_url: "",
            },
        });
        expect(result.project?.demo_url).toBeNull();
        expect(result.project?.repo_url).toBeNull();
    });

    it("preserves null and undefined URLs", () => {
        const resultWithNull = UpdateTeamRequest.parse({
            project: {
                demo_url: null,
                repo_url: undefined,
            },
        });
        expect(resultWithNull.project?.demo_url).toBeNull();
        expect(resultWithNull.project?.repo_url).toBeUndefined();
    });

    it("rejects a project name longer than 100 characters", () => {
        expect(() => UpdateTeamRequest.parse({ project: { name: "A".repeat(101) } })).toThrow();
    });

    it("accepts a long project description (MAX is now Integer.MAX_VALUE)", () => {
        expect(() =>
            UpdateTeamRequest.parse({ project: { description: "A".repeat(5000) } }),
        ).not.toThrow();
    });

    it("rejects an invalid demo URL", () => {
        expect(() => UpdateTeamRequest.parse({ project: { demo_url: "not-a-url" } })).toThrow();
    });

    it("rejects a demo URL longer than 2048 characters", () => {
        expect(() =>
            UpdateTeamRequest.parse({
                project: { demo_url: "https://example.com/" + "a".repeat(2048) },
            }),
        ).toThrow();
    });

    it("enforces the sourcing notes size limit", () => {
        expect(() =>
            UpdateTeamRequest.parse({
                project: { sourcing: "A".repeat(MAX_PROJECT_SOURCE_LENGTH + 1) },
            }),
        ).toThrow();
    });
});

describe("SubmitTeamRequest", () => {
    it("accepts a valid submission", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                pathway: "junior",
                project: {
                    name: "Cool Project",
                    description: "A".repeat(30),
                    demo_url: "https://example.com",
                    repo_url: "https://github.com/user/repo",
                },
            }),
        ).not.toThrow();
    });

    it("rejects a submission with missing project name", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                pathway: "junior",
                project: {
                    name: "",
                    description: "A".repeat(30),
                    demo_url: "https://example.com",
                    repo_url: "https://github.com/user/repo",
                },
            }),
        ).toThrow();
    });

    it("rejects a submission with too short description", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                pathway: "junior",
                project: {
                    name: "Cool Project",
                    description: "Too short",
                    demo_url: "https://example.com",
                    repo_url: "https://github.com/user/repo",
                },
            }),
        ).toThrow();
    });

    it("rejects a submission with invalid demo URL", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                pathway: "junior",
                project: {
                    name: "Cool Project",
                    description: "A".repeat(30),
                    demo_url: "not-a-url",
                    repo_url: "https://github.com/user/repo",
                },
            }),
        ).toThrow();
    });

    it("rejects a submission with invalid repo URL", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                pathway: "junior",
                project: {
                    name: "Cool Project",
                    description: "A".repeat(30),
                    demo_url: "https://example.com",
                    repo_url: "not-a-url",
                },
            }),
        ).toThrow();
    });

    it("rejects a submission with missing pathway", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                project: {
                    name: "Cool Project",
                    description: "A".repeat(30),
                    demo_url: "https://example.com",
                    repo_url: "https://github.com/user/repo",
                },
            }),
        ).toThrow();
    });

    it("rejects a project name longer than 100 characters", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                pathway: "junior",
                project: {
                    name: "A".repeat(101),
                    description: "A".repeat(30),
                    demo_url: "https://example.com",
                    repo_url: "https://github.com/user/repo",
                },
            }),
        ).toThrow();
    });

    it("accepts a long project description in submission (MAX now Integer.MAX_VALUE)", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                pathway: "junior",
                project: {
                    name: "Cool Project",
                    description: "A".repeat(5000),
                    demo_url: "https://example.com",
                    repo_url: "https://github.com/user/repo",
                },
            }),
        ).not.toThrow();
    });

    it("rejects a demo URL longer than 2048 characters", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                pathway: "junior",
                project: {
                    name: "Cool Project",
                    description: "A".repeat(30),
                    demo_url: "https://example.com/" + "a".repeat(2048),
                    repo_url: "https://github.com/user/repo",
                },
            }),
        ).toThrow();
    });

    it("enforces the sourcing notes size limit in submission", () => {
        expect(() =>
            SubmitTeamRequest.parse({
                pathway: "junior",
                project: {
                    name: "Cool Project",
                    description: "A".repeat(30),
                    demo_url: "https://example.com",
                    repo_url: "https://github.com/user/repo",
                    sourcing: "A".repeat(MAX_PROJECT_SOURCE_LENGTH + 1),
                },
            }),
        ).toThrow();
    });
});

describe("AddTeamMemberRequest", () => {
    it("accepts a valid @basischina.com email", () => {
        expect(() => AddTeamMemberRequest.parse({ email: "member@basischina.com" })).not.toThrow();
    });

    it("rejects a non-basis email", () => {
        expect(() => AddTeamMemberRequest.parse({ email: "member@gmail.com" })).toThrow();
    });

    it("rejects an invalid email format", () => {
        expect(() => AddTeamMemberRequest.parse({ email: "not-an-email" })).toThrow();
    });

    it("rejects an email longer than 254 characters", () => {
        const longLocal = "a".repeat(250);
        expect(() =>
            AddTeamMemberRequest.parse({ email: `${longLocal}@basischina.com` }),
        ).toThrow();
    });
});

describe("GetTeamsQuery", () => {
    it("accepts valid judging and season_id", () => {
        const result = GetTeamsQuery.parse({ judging: "true", season_id: "1" });
        expect(result.judging).toBe(true);
        expect(result.season_id).toBe(1);
    });

    it("accepts a bounded judging page", () => {
        const result = GetTeamsQuery.parse({ judging: "true", page: "2", page_size: "25" });
        expect(result.page).toBe(2);
        expect(result.page_size).toBe(25);
    });

    it("accepts an empty query", () => {
        const result = GetTeamsQuery.parse({});
        expect(result.judging).toBeUndefined();
        expect(result.season_id).toBeUndefined();
    });

    it("rejects an invalid season_id", () => {
        expect(() => GetTeamsQuery.parse({ season_id: "not-a-number" })).toThrow();
    });

    it("rejects a non-positive season_id", () => {
        expect(() => GetTeamsQuery.parse({ season_id: "0" })).toThrow();
    });

    it("rejects unbounded or invalid judging pagination", () => {
        expect(() => GetTeamsQuery.parse({ page: "0" })).toThrow();
        expect(() => GetTeamsQuery.parse({ page_size: "51" })).toThrow();
        expect(() => GetTeamsQuery.parse({ page: "1.5" })).toThrow();
    });
});

describe("TeamIdParams", () => {
    it("accepts a positive integer id", () => {
        expect(() => TeamIdParams.parse({ id: "1" })).not.toThrow();
    });

    it("rejects a non-numeric id", () => {
        expect(() => TeamIdParams.parse({ id: "abc" })).toThrow();
    });

    it("rejects a negative id", () => {
        expect(() => TeamIdParams.parse({ id: "-1" })).toThrow();
    });
});

describe("UserIdParams", () => {
    it("accepts a positive integer id", () => {
        expect(() => UserIdParams.parse({ id: "1" })).not.toThrow();
    });

    it("rejects a non-numeric id", () => {
        expect(() => UserIdParams.parse({ id: "abc" })).toThrow();
    });
});

describe("BasisEmail", () => {
    it("accepts an email with uppercase local part", () => {
        expect(() => BasisEmail.parse("User@basischina.com")).not.toThrow();
    });

    it("accepts an email with uppercase domain", () => {
        expect(() => BasisEmail.parse("user@BASISCHINA.COM")).not.toThrow();
    });

    it("accepts an email at exactly max length", () => {
        const localLen = 254 - "@basischina.com".length;
        const email = "a".repeat(localLen) + "@basischina.com";
        expect(email.length).toBe(254);
        expect(() => BasisEmail.parse(email)).not.toThrow();
    });

    it("rejects an email exceeding max length", () => {
        const localLen = 254 - "@basischina.com".length + 1;
        const email = "a".repeat(localLen) + "@basischina.com";
        expect(() => BasisEmail.parse(email)).toThrow();
    });

    it("rejects a @gmail.com email", () => {
        expect(() => BasisEmail.parse("test@gmail.com")).toThrow();
    });

    it("rejects a @outlook.com email", () => {
        expect(() => BasisEmail.parse("test@outlook.com")).toThrow();
    });

    it("rejects a @yahoo.com email", () => {
        expect(() => BasisEmail.parse("test@yahoo.com")).toThrow();
    });

    it("rejects an email with a subdomain (not @basischina.com)", () => {
        expect(() => BasisEmail.parse("test@sub.basischina.com")).toThrow();
    });

    it("rejects an email with a multi-level subdomain", () => {
        expect(() => BasisEmail.parse("test@a.b.basischina.com")).toThrow();
    });

    it("accepts an email with dots in the local part", () => {
        expect(() => BasisEmail.parse("test.user@basischina.com")).not.toThrow();
    });

    it("accepts an email with a plus tag", () => {
        expect(() => BasisEmail.parse("test+tag@basischina.com")).not.toThrow();
    });

    it("accepts an email with numbers in the local part", () => {
        expect(() => BasisEmail.parse("test123@basischina.com")).not.toThrow();
    });
});

describe("TeamName", () => {
    it("accepts a name with unicode (Chinese)", () => {
        expect(() => TeamName.parse("团队名称")).not.toThrow();
    });

    it("accepts a name with unicode (Japanese)", () => {
        expect(() => TeamName.parse("チーム名")).not.toThrow();
    });

    it("accepts a name with emoji", () => {
        expect(() => TeamName.parse("Team 🚀")).not.toThrow();
    });

    it("accepts a name with a hyphen", () => {
        expect(() => TeamName.parse("Team-Name")).not.toThrow();
    });

    it("accepts a name with an apostrophe", () => {
        expect(() => TeamName.parse("Team's Name")).not.toThrow();
    });

    it("accepts a numeric name", () => {
        expect(() => TeamName.parse("123456")).not.toThrow();
    });

    it("accepts a name with spaces", () => {
        expect(() => TeamName.parse("My Super Team")).not.toThrow();
    });

    it("accepts a name with special characters", () => {
        expect(() => TeamName.parse("Team #1 & Co.")).not.toThrow();
    });

    it("accepts a name with leading space", () => {
        expect(() => TeamName.parse(" Leading")).not.toThrow();
    });

    it("accepts a name with trailing space", () => {
        expect(() => TeamName.parse("Trailing ")).not.toThrow();
    });

    it("accepts a name with Cyrillic characters", () => {
        expect(() => TeamName.parse("Команда")).not.toThrow();
    });

    it("rejects a name with only one character", () => {
        expect(() => TeamName.parse("A")).toThrow();
    });

    it("rejects a name longer than 30 characters", () => {
        expect(() => TeamName.parse("A".repeat(31))).toThrow();
    });
});

describe("ProjectName", () => {
    it("accepts a 1-character name", () => {
        expect(() => ProjectName.parse("A")).not.toThrow();
    });

    it("accepts a 100-character name", () => {
        expect(() => ProjectName.parse("A".repeat(100))).not.toThrow();
    });

    it("rejects a 101-character name", () => {
        expect(() => ProjectName.parse("A".repeat(101))).toThrow();
    });

    it("rejects an empty name", () => {
        expect(() => ProjectName.parse("")).toThrow();
    });

    it("accepts a name with unicode", () => {
        expect(() => ProjectName.parse("我的项目")).not.toThrow();
    });

    it("accepts a name with special characters", () => {
        expect(() => ProjectName.parse("Project #1: Hello!")).not.toThrow();
    });

    it("accepts a name with spaces", () => {
        expect(() => ProjectName.parse("My Awesome Project")).not.toThrow();
    });

    it("accepts a numeric name", () => {
        expect(() => ProjectName.parse("1234567890")).not.toThrow();
    });

    it("accepts a name with dots and hyphens", () => {
        expect(() => ProjectName.parse("project.v2-final")).not.toThrow();
    });

    it("accepts a name with emoji", () => {
        expect(() => ProjectName.parse("Cool Project ✨")).not.toThrow();
    });
});

describe("ProjectDescription", () => {
    it("accepts exactly 30 characters", () => {
        expect(() => ProjectDescription.parse("A".repeat(30))).not.toThrow();
    });

    it("accepts 2000 characters", () => {
        expect(() => ProjectDescription.parse("A".repeat(2000))).not.toThrow();
    });

    it("accepts 5000 characters (MAX now Integer.MAX_VALUE)", () => {
        expect(() => ProjectDescription.parse("A".repeat(5000))).not.toThrow();
    });

    it("rejects 29 characters", () => {
        expect(() => ProjectDescription.parse("A".repeat(29))).toThrow();
    });

    it("rejects a very short description", () => {
        expect(() => ProjectDescription.parse("Short")).toThrow();
    });

    it("accepts unicode text", () => {
        const desc = "这是一个项目描述，用于测试Unicode字符支持情况是否正常运作中。";
        expect(() => ProjectDescription.parse(desc)).not.toThrow();
    });

    it("accepts multi-line text", () => {
        const desc = "Line one.\nLine two.\nLine three.\n".repeat(10);
        expect(() => ProjectDescription.parse(desc)).not.toThrow();
    });

    it("accepts markdown-like content", () => {
        const desc = "# Title\n\nThis is **bold** and *italic*.\n- List item\n- Another".repeat(3);
        expect(() => ProjectDescription.parse(desc)).not.toThrow();
    });

    it("accepts numeric content", () => {
        expect(() => ProjectDescription.parse("1234567890 ".repeat(3))).not.toThrow();
    });

    it("accepts content with special symbols", () => {
        expect(() =>
            ProjectDescription.parse("Special: @#$%^&*()_+-=[]{}|;':\",./<>?~`".repeat(2)),
        ).not.toThrow();
    });
});

describe("ProjectUrl", () => {
    it("accepts a valid https URL with path", () => {
        expect(() => ProjectUrl.parse("https://example.com/path/to/page")).not.toThrow();
    });

    it("accepts a URL with query parameters", () => {
        expect(() => ProjectUrl.parse("https://example.com/page?foo=bar&baz=qux")).not.toThrow();
    });

    it("accepts a URL at exactly max length", () => {
        const base = "https://example.com/";
        const padding = "a".repeat(2048 - base.length);
        expect(() => ProjectUrl.parse(base + padding)).not.toThrow();
    });

    it("rejects a URL exceeding max length", () => {
        const base = "https://example.com/";
        const padding = "a".repeat(2048 - base.length + 1);
        expect(() => ProjectUrl.parse(base + padding)).toThrow();
    });

    it("accepts a URL with an IP address", () => {
        expect(() => ProjectUrl.parse("https://192.168.1.1/path")).not.toThrow();
    });

    it("accepts a URL with a port number", () => {
        expect(() => ProjectUrl.parse("https://example.com:8080/path")).not.toThrow();
    });

    it("accepts a URL with a fragment", () => {
        expect(() => ProjectUrl.parse("https://example.com/page#section")).not.toThrow();
    });

    it("accepts an empty string", () => {
        expect(() => ProjectUrl.parse("")).not.toThrow();
    });

    it.each([
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "https://user:password@example.com/path",
    ])("rejects unsafe external URL %s", (value) => {
        expect(() => ProjectUrl.parse(value)).toThrow();
    });

    it("accepts a URL with subdomain", () => {
        expect(() => ProjectUrl.parse("https://sub.example.com/path")).not.toThrow();
    });

    it("accepts a URL with a deep path", () => {
        expect(() => ProjectUrl.parse("https://example.com/a/b/c/d/e/f/g/h")).not.toThrow();
    });
});

describe("PositiveIntParam", () => {
    it("parses 1 as 1", () => {
        expect(PositiveIntParam.parse("1")).toBe(1);
    });

    it("parses 42 as 42", () => {
        expect(PositiveIntParam.parse("42")).toBe(42);
    });

    it("parses a large number", () => {
        expect(PositiveIntParam.parse("999999999")).toBe(999999999);
    });

    it("rejects 0", () => {
        expect(() => PositiveIntParam.parse("0")).toThrow();
    });

    it("rejects a negative number", () => {
        expect(() => PositiveIntParam.parse("-1")).toThrow();
    });

    it("rejects a float", () => {
        expect(() => PositiveIntParam.parse("1.5")).toThrow();
    });

    it("rejects a non-numeric string", () => {
        expect(() => PositiveIntParam.parse("abc")).toThrow();
    });

    it("rejects an empty string", () => {
        expect(() => PositiveIntParam.parse("")).toThrow();
    });

    it("rejects Infinity", () => {
        expect(() => PositiveIntParam.parse("Infinity")).toThrow();
    });

    it("rejects a negative float", () => {
        expect(() => PositiveIntParam.parse("-1.5")).toThrow();
    });

    it("rejects NaN", () => {
        expect(() => PositiveIntParam.parse("NaN")).toThrow();
    });
});

describe("BooleanString", () => {
    it('transforms "true" to true', () => {
        expect(BooleanString.parse("true")).toBe(true);
    });

    it('transforms "false" to false', () => {
        expect(BooleanString.parse("false")).toBe(false);
    });

    it('rejects uppercase "TRUE"', () => {
        expect(() => BooleanString.parse("TRUE")).toThrow();
    });

    it('rejects capitalized "True"', () => {
        expect(() => BooleanString.parse("True")).toThrow();
    });

    it('rejects uppercase "FALSE"', () => {
        expect(() => BooleanString.parse("FALSE")).toThrow();
    });

    it('rejects "1"', () => {
        expect(() => BooleanString.parse("1")).toThrow();
    });

    it('rejects "0"', () => {
        expect(() => BooleanString.parse("0")).toThrow();
    });

    it('rejects "yes"', () => {
        expect(() => BooleanString.parse("yes")).toThrow();
    });

    it('rejects "no"', () => {
        expect(() => BooleanString.parse("no")).toThrow();
    });

    it("rejects an empty string", () => {
        expect(() => BooleanString.parse("")).toThrow();
    });
});

describe("UpdateTeamRequest - additional", () => {
    it("accepts a name with unicode", () => {
        expect(() => UpdateTeamRequest.parse({ name: "新团队" })).not.toThrow();
    });

    it("accepts a name with special characters", () => {
        expect(() => UpdateTeamRequest.parse({ name: "Team #42 & Friends" })).not.toThrow();
    });

    it("accepts a partial project with only name", () => {
        expect(() =>
            UpdateTeamRequest.parse({
                project: { name: "My Project" },
            }),
        ).not.toThrow();
    });

    it("accepts a partial project with only description", () => {
        expect(() =>
            UpdateTeamRequest.parse({
                project: { description: "A valid description text here" },
            }),
        ).not.toThrow();
    });

    it("accepts a partial project with only demo_url", () => {
        expect(() =>
            UpdateTeamRequest.parse({
                project: { demo_url: "https://example.com" },
            }),
        ).not.toThrow();
    });

    it("accepts a partial project with only repo_url", () => {
        expect(() =>
            UpdateTeamRequest.parse({
                project: { repo_url: "https://github.com/user/repo" },
            }),
        ).not.toThrow();
    });

    it("accepts sourcing as an empty string", () => {
        expect(() =>
            UpdateTeamRequest.parse({
                project: {
                    name: "Project",
                    description: "A valid description",
                    demo_url: "https://example.com",
                    repo_url: "https://github.com/user/repo",
                    sourcing: "",
                },
            }),
        ).not.toThrow();
    });

    it("accepts a description at exactly 2000 characters", () => {
        expect(() =>
            UpdateTeamRequest.parse({
                project: { description: "A".repeat(2000) },
            }),
        ).not.toThrow();
    });

    it("accepts a demo_url at exactly 2048 characters", () => {
        const base = "https://example.com/";
        const padding = "a".repeat(2048 - base.length);
        expect(() =>
            UpdateTeamRequest.parse({
                project: { demo_url: base + padding },
            }),
        ).not.toThrow();
    });

    it("transforms an empty repo_url to null", () => {
        const result = UpdateTeamRequest.parse({
            project: { repo_url: "" },
        });
        expect(result.project?.repo_url).toBeNull();
    });
});

describe("TeamUserParams", () => {
    it("accepts valid id and user", () => {
        expect(() => TeamUserParams.parse({ id: "1", user: "2" })).not.toThrow();
    });

    it("rejects a non-numeric id", () => {
        expect(() => TeamUserParams.parse({ id: "abc", user: "1" })).toThrow();
    });

    it("rejects a non-numeric user", () => {
        expect(() => TeamUserParams.parse({ id: "1", user: "abc" })).toThrow();
    });

    it("rejects a negative id", () => {
        expect(() => TeamUserParams.parse({ id: "-1", user: "1" })).toThrow();
    });

    it("rejects a negative user", () => {
        expect(() => TeamUserParams.parse({ id: "1", user: "-1" })).toThrow();
    });

    it("rejects zero id", () => {
        expect(() => TeamUserParams.parse({ id: "0", user: "1" })).toThrow();
    });
});
