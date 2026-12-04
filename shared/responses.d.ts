interface ProfileTheme {
    mode: "url" | "emoji" | "gradient";
    value: string;
}

interface APIAward {
    namespace: string;
    name: string;
    description: string;
    icon: string;
    meta: Record<string, unknown>;
    color: string;
    text: string;
}

interface APIUser {
    id: number;
    email?: string;
    name: string | null;
    team_id?: number | null;
    profile_theme: ProfileTheme | null;
    profile_picture: string | null;
}

interface APITeam {
    id: number;
    name: string;
    pathway: TeamPathway | null;
    rank?: number | null;
    score?: number | null;
    season_id: number;
    project: {
        name: string;
        description: string;
        demo_url: string | null;
        repo_url: string | null;
        submitted: boolean;
        sourcing: string;
    };
    awards: APIAward[];
}

interface JudgeQueueEvaluation {
    scores: Record<string, number>;
    reasoning: string;
}

interface JudgeQueueItem {
    team: APITeam;
    evaluated: boolean;
    evaluation: JudgeQueueEvaluation | null;
}

interface GetJudgingQueueResponse {
    items: JudgeQueueItem[];
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
}

interface JudgingHistoryItem {
    team: APITeam;
    rubric_name: string;
    rubric_version: number;
    track_name: string;
    normalized_score: number | null;
    scores: Record<string, number>;
    criteria: ScoreFeedbackCriterionResponse[];
    reasoning: string;
    unavailable?: boolean;
}

interface GetJudgingHistoryResponse {
    season: { id: number; name: string };
    items: JudgingHistoryItem[];
    unavailable_evaluations: number;
}

interface GetUserResponse extends APIUser {
    team: APITeam | null;
    past_teams: APITeam[];
}

type GetTeamResponse = APITeam;

interface ScoreFeedbackCriterionResponse {
    id: string;
    name: string;
    description?: string;
    weight?: number;
    minScore: number;
    maxScore: number;
}

interface PublicSeason {
    id: number;
    name: string;
    event_title: string;
    event_description: string;
    is_active: number;
    status: string;
    results_published: number;
    start_timestamp: number;
    end_timestamp: number;
    voting_start_timestamp: number;
    voting_end_timestamp: number;
    results_open_timestamp: number;
    theme_name: string | null;
    theme_description: string | null;
}

type CreateTeamResponse = APITeam;

type GetTeamMembersResponse = {
    id: number;
    email: string;
    name: string | null;
    team_id: number | null;
}[];

interface TeamInviteResponse {
    id: number;
    email: string;
}

type GetTeamInvitesResponse = {
    invites: TeamInviteResponse[];
};

interface UserTeamInviteResponse {
    id: number;
    team_id: number;
    team_name: string;
}

type GetUserInvitesResponse = {
    invites: UserTeamInviteResponse[];
};

interface JudgingSummaryItem {
    season_id: number;
    season_name: string;
    project_count: number;
    submitted_count: number;
    scored_count: number;
}

type GetJudgingSummaryResponse = {
    current: JudgingSummaryItem | null;
    past: JudgingSummaryItem[];
};
