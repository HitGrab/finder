import { DebounceCallbackRegistry } from "../debounce-callback-registry";
import { RuleBook } from "../rules/rule-book";
import { FinderOnChangeCallback, FinderOnFirstUserInteractCallback, FinderOnInitCallback, FinderOnReadyCallback, FinderTouchCallback } from "./event-types";
import {
    RuleDefinition,
    GroupByRuleDefinition,
    SearchRuleDefinition,
    SortByRuleDefinition,
    HydratedFilterRuleDefinition,
    RuleEffect,
    FilterOption,
    RuleDictionary,
} from "./rule-types";

export interface FinderConstructorOptions<FItem, FContext = any> {
    rules?: RuleDefinition<FItem, FContext>[] | Partial<RuleDictionary<FItem, FContext>>;
    effects?: RuleEffect<FItem, FContext>[];
    context?: FContext;
    isLoading?: boolean;
    disabled?: boolean;

    initialSearchTerm?: string;
    initialSortBy?: string;
    initialSortDirection?: SortDirection;
    initialGroupBy?: string;
    initialGroupBySortDirection?: SortDirection;
    initialFilters?: Record<string, any>;

    // maybe a little verbose
    ignoreSortByRulesWhileSearchRuleIsActive?: boolean;
    ignoreGroupByRulesWhileSearchRuleIsActive?: boolean;

    // Force items to use a group rule.
    // If no groupBy is set, the first valid group rule will be used.
    requireGroup?: boolean;

    // Pagination properties
    page?: number;
    numItemsPerPage?: number;
    resetPaginationOn?: ("change" | "search" | "filter" | "sortBy" | "groupBy")[];

    // Triggered after Finder initializes for the first time.
    onInit?: FinderOnInitCallback;

    // A valid items array was received
    onReady?: FinderOnReadyCallback;

    // Triggered the first time a user interacts with the component.
    onFirstUserInteraction?: FinderOnFirstUserInteractCallback;

    // When values are changed, a snapshot is emitted to listeners
    onChange?: FinderOnChangeCallback;
}

export interface FinderResultGroup<FItem> {
    id: string;
    items: FItem[];
}

export type SortDirection = "asc" | "desc" | ("asc" | "desc")[];

export interface ResultSnapshot<FItem> {
    items?: FItem[];
    groups?: FinderResultGroup<FItem>[];
    numMatchedItems: number;
    numTotalItems: number;
    hasGroupByRule: boolean;
}

export interface MixinInjectedDependencies<FItem = any> {
    isLoading: () => boolean;
    isDisabled: () => boolean;
    getRuleBook: () => RuleBook<FItem>;
    touch: FinderTouchCallback;
    getItems: () => FItem[];
    testItems: (serializedMixins: SnapshotSerializedMixins, isAdditive?: boolean) => FItem[];
    testGroups: (serializedMixins: SnapshotSerializedMixins, isAdditive?: boolean) => FinderResultGroup<FItem>[];
    debouncer: ReturnType<typeof DebounceCallbackRegistry>;
}

export type EventCallback<T = any> = (payload?: T) => void;

export interface SnapshotOptions<FItem, FContext> {
    items: FItem[];
    context: FContext;
    mixins: SnapshotSerializedMixins;
}
export interface SnapshotSerializedMixins {
    search?: SerializedSearchMixin;
    filters?: SerializedFiltersMixin;
    sortBy?: SerializedSortByMixin;
    pagination?: SerializedPaginationMixin;
    groupBy?: SerializedGroupByMixin;
}

export interface SerializedSearchMixin {
    searchTerm: string;
    rule?: SearchRuleDefinition;
}

export interface SerializedFiltersMixin {
    rules: HydratedFilterRuleDefinition[];
    values: Record<string, any>;
}

export interface SerializedSortByMixin {
    rule?: SortByRuleDefinition;
    sortDirection?: SortDirection;
}

export interface SerializedPaginationMixin {
    page: number;
    numItemsPerPage?: number;
}

export interface SerializedGroupByMixin {
    rule?: GroupByRuleDefinition;
    groupBySortDirection?: SortDirection;
}

export interface PaginationMixinInterface {
    page: number;
    offset: number;
    numItemsPerPage: number | undefined;
    numTotalItems: number;
    lastPage: number | undefined;
    isPaginated: boolean;
    setPage: (value: number) => void;
    setNumItemsPerPage: (value: number) => void;
}

export interface SearchRuleSuggestion {
    rule: HydratedFilterRuleDefinition;
    optionMatches?: FilterOption[];
}

export type FinderStatus = "loading" | "empty" | "items" | "groups" | "noMatches";
