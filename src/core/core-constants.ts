import { FinderStatus } from "./types/core-types";

export const STATUS = {
    LOADING: "loading",
    EMPTY: "empty",
    GROUPS: "groups",
    ITEMS: "items",
    NO_MATCHES: "noMatches",
} as const satisfies Record<string, FinderStatus>;

export const FINDER_OPTION_SYMBOL = Symbol("option");
