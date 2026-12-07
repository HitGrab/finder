import { ElementType, PropsWithChildren, ReactElement, RefObject } from "react";
//#region src/core/core-constants.d.ts
declare const FINDER_OPTION_SYMBOL: unique symbol;
//#endregion
//#region src/core/events/event-constants.d.ts
declare const EVENT_SOURCE: {
  readonly CORE: "core";
  readonly SEARCH: "search";
  readonly FILTER: "filter";
  readonly GROUP_BY: "groupBy";
  readonly SORT_BY: "sortBy";
  readonly PAGINATION: "pagination";
};
declare const EVENTS: {
  readonly INIT: "init";
  readonly FIRST_USER_INTERACTION: "firstUserInteraction";
  readonly READY: "ready";
  readonly CHANGE: "change";
  readonly SET_ITEMS: "setItems";
  readonly SET_IS_LOADING: "setIsLoading";
  readonly SET_IS_DISABLED: "setIsDisabled";
  readonly SET_CONTEXT: "setContext";
  readonly SET_SEARCH_TERM: "setSearchTerm";
  readonly RESET_SEARCH_TERM: "resetSearchTerm";
  readonly SET_FILTER: "setFilter";
  readonly RESET_FILTERS: "resetFilters";
  readonly SET_SORT_BY: "setSortBy";
  readonly SET_SORT_BY_DIRECTION: "setSortDirection";
  readonly SET_GROUP_BY: "setGroupBy";
  readonly SET_GROUP_SORT_BY_DIRECTION: "setGroupBySortDirection";
  readonly SET_PAGE: "setPage";
  readonly SET_NUM_ITEMS_PER_PAGE: "setNumItemsPerPage";
  readonly SYNC_UPDATED_AT: "syncUpdatedAt";
};
//#endregion
//#region src/core/types/event-types.d.ts
interface FinderSharedEventProps {
  source: (typeof EVENT_SOURCE)[keyof typeof EVENT_SOURCE];
  event: FinderEventName;
  timestamp: number;
  instance: FinderCore;
}
interface FinderInitEvent extends FinderSharedEventProps {
  event: "init";
}
interface FinderFirstUserInteractionEvent extends FinderSharedEventProps {
  event: "firstUserInteraction";
}
interface FinderReadyEvent extends FinderSharedEventProps {
  event: "ready";
}
type FinderEvent = FinderInitEvent | FinderFirstUserInteractionEvent | FinderReadyEvent | FinderChangeEvent;
type FinderOnInitCallback = (event: FinderInitEvent) => void;
type FinderOnReadyCallback = (event: FinderReadyEvent) => void;
type FinderOnFirstUserInteractCallback = (event: FinderFirstUserInteractionEvent) => void;
type FinderOnChangeCallback = (event: FinderChangeEvent) => void;
/**
 * Internal communication between mixins and core
 */
interface FinderTouchEvent {
  source: (typeof EVENT_SOURCE)[keyof typeof EVENT_SOURCE];
  event: FinderEventName;
  current: any;
  initial: any;
  rule?: RuleDefinition;
}
/**
 * External type that consumers will receive
 */
type FinderChangeEvent = FinderTouchEvent & FinderSharedEventProps;
type FinderEventName = (typeof EVENTS)[keyof typeof EVENTS];
//#endregion
//#region src/core/finder-core.d.ts
/**
 * This thin wrapper around FinderCoreImplementation defines the mixin interfaces and hides private methods.
 */
declare class FinderCore<FItem = any, FContext = any> {
  #private;
  constructor(items: FItem[] | null | undefined, options: FinderConstructorOptions<FItem, FContext>);
  get items(): FItem[];
  get context(): FContext;
  get isLoading(): boolean;
  get disabled(): boolean;
  get status(): FinderStatus;
  get updatedAt(): number;
  get events(): {
    on: (event: FinderEventName, callback: EventCallback) => void;
    off: (event: FinderEventName, callback: EventCallback) => void;
    silently: (callback: EventCallback) => void;
    isSilent: () => boolean;
  };
  /**
   * Mixin interfaces
   */
  get matches(): ResultSnapshot<FItem>;
  get search(): {
    activeRule: SearchRuleDefinition<any, any> | undefined;
    searchTerm: string;
    suggestedFilters: SearchRuleSuggestion[];
    hasSearchTerm: boolean;
    hasSearchRule: boolean;
    setSearchTerm: (value: string) => void;
    reset: () => void;
    test: (searchTerm: string, isAdditive?: boolean) => FItem[];
  };
  get filters(): {
    values: Record<string, any>;
    raw: {
      [k: string]: any;
    };
    rules: Record<string, HydratedFilterRuleDefinition<any, any, any>>;
    activeRules: HydratedFilterRuleDefinition<any, any, any>[];
    get: <FValue>(identifier: string | AnyFilterRuleDefinition<any, FValue>) => any;
    add: <FValue>(identifier: string | AnyFilterRuleDefinition<any, FValue>, optionOrValue: FValue | StableFilterOption<FValue>) => void;
    has: <FValue>(identifier: string | AnyFilterRuleDefinition<any, FValue>, optionOrValue?: FValue | StableFilterOption<FValue> | undefined) => boolean;
    toggle: <FValue>(identifier: string | AnyFilterRuleDefinition<any, FValue>, optionOrValue?: FValue | StableFilterOption<FValue> | undefined) => void;
    set: <FValue>(identifier: string | AnyFilterRuleDefinition<any, FValue>, optionOrValue?: (FValue | StableFilterOption<FValue>) | (FValue | StableFilterOption<FValue>)[]) => void;
    delete: <FValue>(identifier: string | AnyFilterRuleDefinition<any, FValue>, optionOrValue?: FValue | StableFilterOption<FValue> | undefined) => void;
    reset: () => void;
    getRule: <FValue>(identifier: string | AnyFilterRuleDefinition<any, FValue>) => HydratedFilterRuleDefinition<any, any, any>;
    hasRule: <FValue>(identifier: string | AnyFilterRuleDefinition<any, FValue>) => boolean;
    test: (options: FilterTestOptions) => any[];
    testRule: ({ rule: identifier, value, ...options }: FilterTestRuleOptions) => any[];
    testRuleOptions: (identifier: string | AnyFilterRuleDefinition<any, never>, isAdditive?: boolean) => Map<any, any>;
  };
  get sortBy(): {
    rules: Record<string, SortByRuleDefinition<any, any>>;
    activeRule: SortByRuleDefinition<any, any> | undefined;
    sortDirection: SortDirection;
    userHasSetSortDirection: boolean;
    set: (identifier?: RuleIdentifier, incomingSortDirection?: SortDirection) => void;
    toggle: (identifier: RuleIdentifier) => void;
    isRuleActive: (identifier: RuleIdentifier) => boolean;
    reset: () => void;
    setSortDirection: (incomingSortDirection?: SortDirection) => void;
    cycleSortDirection: () => void;
    toggleSortDirection: () => void;
  };
  get groupBy(): {
    rules: Record<string, GroupByRuleDefinition<any, any>>;
    activeRule: GroupByRuleDefinition<any, any> | undefined;
    requireGroup: boolean;
    groupBySortDirection: SortDirection | undefined;
    set: (identifier?: RuleIdentifier) => void;
    toggle: (identifier: RuleIdentifier) => void;
    setGroupSortDirection: (direction?: SortDirection) => void;
    setRequireGroup: (value: boolean) => void;
    test: (identifier: RuleIdentifier, groupBySortDirection?: SortDirection, isAdditive?: boolean) => FinderResultGroup<FItem>[];
    reset: () => void;
  };
  get pagination(): {
    page: number;
    offset: number;
    numItemsPerPage: number | undefined;
    numTotalItems: number;
    lastPage: number | undefined;
    isPaginated: boolean;
    setPage: (value?: number) => void;
    setNumItemsPerPage: (value?: number) => void;
  };
  get rules(): HydratedRuleDictionary<any, any>;
  getRule<T extends RuleDefinition>(identifier: string | RuleDefinition): T;
  hasRule(identifier: string | RuleDefinition): boolean;
  /**
   * Mutators
   */
  setItems(items: FItem[] | null | undefined): void;
  setIsLoading(value?: boolean): void;
  setIsDisabled(value?: boolean): void;
  setRules(definitions?: RuleDefinition<FItem, FContext>[] | Partial<RuleDictionary<FItem, FContext>>): void;
  setEffects(effects?: RuleEffect<FItem>[]): void;
  setContext(context?: FContext): void;
  /**
   * Utils
   */
  test(mixins: SnapshotSerializedMixins, isAdditive?: boolean): FItem[];
  toJSON(): Omit<FinderConstructorOptions<FItem, any>, "rules">;
}
//#endregion
//#region src/core/types/rule-types.d.ts
/**
 * Select a property from the item to sort by.
 */
type FinderPropertySelector<FItem, FContext = any> = (item: FItem, context: FContext) => string | number;
interface Rule {
  id: string;
  debounceMilliseconds?: number;
  label?: string;
  hidden?: boolean;
}
type RuleDefinition<FItem = any, FContext = any> = SearchRuleDefinition<FItem, FContext> | FilterRuleDefinition<FItem, FContext> | SortByRuleDefinition<FItem, FContext> | GroupByRuleDefinition<FItem, FContext>;
interface SearchRuleDefinition<FItem = any, FContext = any> extends Omit<Rule, "id"> {
  id?: string;
  searchFn?: (item: FItem, context: FContext) => string | string[];
  suggestFiltersFrom?: string | AnyFilterRuleDefinition | (string | AnyFilterRuleDefinition)[];
}
/**
 * Describes the display of a filter or sort option.
 */
interface FilterOption<FValue = any> {
  label?: string;
  value: FValue;
  disabled?: boolean;
}
interface StableFilterOption<FValue = any> extends FilterOption<FValue> {
  _finderOption: typeof FINDER_OPTION_SYMBOL;
}
interface FilterRuleDefinition<FItem = any, FValue = any, FContext = any> extends Rule {
  filterFn: (item: FItem, value: FValue, context: FContext) => boolean;
  required?: boolean;
  strictOptions?: boolean;
  multiple?: boolean;
  boolean?: boolean;
  options?: FilterOption<FValue>[] | ((options: {
    items: FItem[];
    context: FContext;
  }) => FilterOption<FValue>[]);
  defaultValue?: any;
}
type AnyFilterRuleDefinition<FItem = any, FValue = any> = Omit<FilterRuleDefinition<FItem, FValue>, "options">;
interface FilterRuleWithBooleanValue<FItem = any, FValue = boolean, FContext = any> extends FilterRuleDefinition<FItem, FValue, FContext> {
  multiple?: false;
  boolean: true;
  defaultValue?: boolean;
  options?: never;
}
interface FilterRuleWithSingleValue<FItem = any, FValue = any, FContext = any> extends FilterRuleDefinition<FItem, FValue, FContext> {
  multiple?: false;
  boolean?: false;
  defaultValue?: FValue;
}
interface FilterRuleWithMultipleValues<FItem = any, FValue = any, FContext = any> extends FilterRuleDefinition<FItem, FValue, FContext> {
  multiple: true;
  boolean?: false;
  defaultValue?: FValue[];
}
/**
 * A hydrated filter has rendered any option generator functions, and narrowed ambiguous properties from FilterRule.
 */
interface HydratedFilterRuleDefinition<FItem = any, FValue = any, FContext = any> extends FilterRuleDefinition<FItem, FValue, FContext> {
  options?: StableFilterOption<FValue>[];
  multiple: boolean;
  boolean: boolean;
  required: boolean;
}
interface SortByRuleDefinition<FItem = any, FContext = any> extends Rule {
  sortFn: FinderPropertySelector<FItem, FContext> | FinderPropertySelector<FItem, FContext>[];
  defaultSortDirection?: SortDirection;
}
interface GroupByRuleDefinition<FItem = any, FContext = any> extends Rule {
  groupFn: (item: FItem, context: FContext) => string | number | (string | number)[];
  sortGroupFn?: FinderPropertySelector<FinderResultGroup<FItem>, FContext>;
  defaultGroupSortDirection?: SortDirection;
  sticky?: {
    header?: string | string[];
    footer?: string | string[];
  } | ((groups: FinderResultGroup<FItem>[], context: FContext) => {
    header?: string | string[];
    footer?: string | string[];
  });
}
interface FilterTestOptions {
  rules: HydratedFilterRuleDefinition[];
  values?: Record<string, any>;
  isAdditive?: boolean;
}
interface FilterTestRuleOptions {
  rule: string | AnyFilterRuleDefinition;
  value: any;
  isAdditive?: boolean;
}
interface RuleEffect<FItem = any, FContext = any> {
  rules: string | RuleDefinition<FItem> | (string | RuleDefinition<FItem>)[] | ((items: FItem[], context: FContext) => string | RuleDefinition<FItem> | (string | RuleDefinition<FItem>)[]);
  onChange: (instance: FinderCore<FItem, FContext>, rule: RuleDefinition<FItem>) => void;
}
interface RuleDictionary<FItem = any, FContext = any> {
  search: SearchRuleDefinition<FItem, FContext> | undefined;
  filter: Record<string, FilterRuleDefinition<FItem, any, FContext>>;
  sortBy: Record<string, SortByRuleDefinition<FItem, FContext>>;
  groupBy: Record<string, GroupByRuleDefinition<FItem, FContext>>;
}
interface HydratedRuleDictionary<FItem = any, FContext = any> {
  search: SearchRuleDefinition<FItem, FContext> | undefined;
  filter: Record<string, HydratedFilterRuleDefinition<FItem, any, FContext>>;
  sortBy: Record<string, SortByRuleDefinition<FItem, FContext>>;
  groupBy: Record<string, GroupByRuleDefinition<FItem, FContext>>;
}
type RuleIdentifier = string | {
  id: string;
};
//#endregion
//#region src/core/types/core-types.d.ts
interface FinderConstructorOptions<FItem, FContext = any> {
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
  ignoreSortByRulesWhileSearchRuleIsActive?: boolean;
  ignoreGroupByRulesWhileSearchRuleIsActive?: boolean;
  requireGroup?: boolean;
  page?: number;
  numItemsPerPage?: number;
  resetPaginationOn?: ("change" | "search" | "filter" | "sortBy" | "groupBy")[];
  onInit?: FinderOnInitCallback;
  onReady?: FinderOnReadyCallback;
  onFirstUserInteraction?: FinderOnFirstUserInteractCallback;
  onChange?: FinderOnChangeCallback;
}
interface FinderResultGroup<FItem> {
  id: string;
  items: FItem[];
}
type SortDirection = "asc" | "desc" | ("asc" | "desc")[];
interface ResultSnapshot<FItem> {
  items?: FItem[];
  groups?: FinderResultGroup<FItem>[];
  numMatchedItems: number;
  numTotalItems: number;
  hasGroupByRule: boolean;
}
type EventCallback<T = any> = (payload?: T) => void;
interface SnapshotSerializedMixins {
  search?: SerializedSearchMixin;
  filters?: SerializedFiltersMixin;
  sortBy?: SerializedSortByMixin;
  pagination?: SerializedPaginationMixin;
  groupBy?: SerializedGroupByMixin;
}
interface SerializedSearchMixin {
  searchTerm: string;
  rule?: SearchRuleDefinition;
}
interface SerializedFiltersMixin {
  rules: HydratedFilterRuleDefinition[];
  values: Record<string, any>;
}
interface SerializedSortByMixin {
  rule?: SortByRuleDefinition;
  sortDirection?: SortDirection;
}
interface SerializedPaginationMixin {
  page: number;
  numItemsPerPage?: number;
}
interface SerializedGroupByMixin {
  rule?: GroupByRuleDefinition;
  groupBySortDirection?: SortDirection;
}
interface SearchRuleSuggestion {
  rule: HydratedFilterRuleDefinition;
  optionMatches?: FilterOption[];
}
type FinderStatus = "loading" | "empty" | "items" | "groups" | "noMatches";
//#endregion
//#region src/core/types/string-match-types.d.ts
/**
 *  These values all point to the transformed haystack.
 */
interface StringMatchSegment {
  index: number;
  length: number;
  is_match: boolean;
  value: string;
}
//#endregion
//#region src/react/types/react-types.d.ts
interface FinderProps<FItem, FContext> extends FinderConstructorOptions<FItem, FContext>, PropsWithChildren {
  items: FItem[] | undefined | null;
  controllerRef?: RefObject<FinderCore<FItem, FContext> | null>;
}
interface FinderOutletProps<FItem = any, FContext = any> {
  empty: {
    context: FContext;
  };
  loading: {
    context: FContext;
  };
  noMatches: {
    context: FContext;
  };
  items: {
    items: FItem[];
    context: FContext;
  };
  groups: {
    groups: FinderResultGroup<FItem>[];
    context: FContext;
  };
}
interface StringMatchSegmentProps {
  segment: StringMatchSegment;
  segmentIndex: number;
}
type FinderSearchTermProp = keyof HTMLElementTagNameMap | ElementType | ElementType<StringMatchSegmentProps>;
//#endregion
//#region src/core/search/string-match-haystack.d.ts
declare class StringMatchHaystack {
  #private;
  raw: string;
  transformed: string;
  constructor(haystack: string);
  getSourceCharacterIndex(transformedCharacterIndex: number): number;
  /**
   * We need to preserve the relationship between the source and the transformed results.
   */
  static composeTransformedHaystackSegments(haystack: string): {
    value: string;
    index: number;
    length: number;
  }[];
}
//#endregion
//#region src/core/search/string-match-tester.d.ts
declare class StringMatchTester {
  #private;
  needle: string;
  haystack: StringMatchHaystack;
  constructor(haystack: string, needle: string);
  get characterIndexes(): number[] | undefined;
  get hasMatch(): boolean;
  get score(): {
    percentOfHaystackMatched: number;
    longestSequentialSequence: number;
  } | undefined;
  get segments(): StringMatchSegment[] | undefined;
}
//#endregion
//#region src/core/utils/rule-type-guards.d.ts
declare function searchRule<FItem, FContext = any>(rule: SearchRuleDefinition<FItem, FContext>): SearchRuleDefinition<FItem, FContext>;
declare function filterRule<FItem, FValue = any, FContext = any, T = FilterRuleWithMultipleValues<FItem, FValue, FContext>>(rule: T): FilterRuleWithMultipleValues<FItem, FValue>;
declare function filterRule<FItem, FValue = boolean, FContext = any, T = FilterRuleWithBooleanValue<FItem, FValue, FContext>>(rule: T): FilterRuleWithBooleanValue<FItem, FValue>;
declare function filterRule<FItem, FValue = any, FContext = any, T = FilterRuleWithSingleValue<FItem, FValue, FContext>>(rule: T): FilterRuleWithSingleValue<FItem, FValue>;
declare function sortByRule<FItem, FContext = any>(rule: SortByRuleDefinition<FItem, FContext>): SortByRuleDefinition<FItem, FContext>;
declare function groupByRule<FItem, FContext = any>(rule: GroupByRuleDefinition<FItem, FContext>): GroupByRuleDefinition<FItem, FContext>;
declare function ruleEffect<FItem = any, FContext = any>(rules: string | RuleDefinition<FItem> | (string | RuleDefinition<FItem>)[] | ((items: FItem[], context: FContext) => string | RuleDefinition<FItem> | (string | RuleDefinition<FItem>)[]), onChange: (instance: FinderCore<FItem, FContext>, rule: RuleDefinition) => void): RuleEffect<FItem, FContext>;
declare function transformFilterToSingleValue<FItem, FValue, FContext = any>(filter: AnyFilterRuleDefinition<FItem, FValue>): FilterRuleWithMultipleValues<FItem, FValue, FContext>;
declare function transformFilterToBoolean<FItem, FValue, FContext = any>(filter: AnyFilterRuleDefinition<FItem, FValue>): FilterRuleWithBooleanValue<FItem, boolean, FContext>;
declare function transformFilterToMultiple<FItem, FValue, FContext = any>(filter: AnyFilterRuleDefinition<FItem, FValue>): FilterRuleWithMultipleValues<FItem, FValue, FContext>;
//#endregion
//#region src/core/rules/dictionary.d.ts
/**
 * Enforce structure for an array of rule of mixed types.
 */
declare function finderRuleset<FItem, FContext = any>(rules?: RuleDefinition<FItem, FContext>[] | Partial<RuleDictionary>): RuleDictionary<FItem, FContext>;
//#endregion
//#region src/react/hooks/use-finder.d.ts
declare function useFinder<FItem = any, FContext = undefined>(): FinderCore<FItem, FContext>;
//#endregion
//#region src/react/components/finder-search-term-haystack.d.ts
interface FinderSearchTermHaystackProps {
  children: string;
  Match?: FinderSearchTermProp;
  Miss?: FinderSearchTermProp;
}
declare function FinderSearchTermHaystack({ Match, Miss, children: haystack }: FinderSearchTermHaystackProps): string | import("react").JSX.Element;
//#endregion
//#region src/react/components/finder-outlet.d.ts
type OutletRenderProp<T> = ElementType<T> | ReactElement<T> | Iterable<ReactElement<T>> | string;
interface FinderOutletContainerProps<FItem, FContext> {
  items?: OutletRenderProp<FinderOutletProps<FItem, FContext>["items"]>;
  groups?: OutletRenderProp<FinderOutletProps<FItem, FContext>["groups"]>;
  loading?: OutletRenderProp<FinderOutletProps<FItem, FContext>["loading"]>;
  empty?: OutletRenderProp<FinderOutletProps<FItem, FContext>["empty"]>;
  noMatches?: OutletRenderProp<FinderOutletProps<FItem, FContext>["noMatches"]>;
}
declare function FinderOutlet<FItem = any, FContext = any>(props: FinderOutletContainerProps<FItem, FContext>): string | import("react").JSX.Element | Iterable<ReactElement<{
  context: FContext;
}, string | import("react").JSXElementConstructor<any>>> | null;
//#endregion
//#region src/react/components/finder.d.ts
declare function Finder<FItem = any, FContext = any>({ items, rules, effects, initialSearchTerm, initialSortBy, initialSortDirection, initialGroupBy, initialGroupBySortDirection, initialFilters, context, isLoading, disabled, page, numItemsPerPage, requireGroup, ignoreSortByRulesWhileSearchRuleIsActive, ignoreGroupByRulesWhileSearchRuleIsActive, onInit, onReady, onFirstUserInteraction, onChange, controllerRef, children }: FinderProps<FItem, FContext>): import("react").JSX.Element;
declare namespace Finder {
  var Outlet: typeof FinderOutlet;
  var SearchTermHaystack: typeof FinderSearchTermHaystack;
}
//#endregion
//#region src/react/hooks/use-finder-ref.d.ts
declare function useFinderRef<FItem = any, FContext = any>(): import("react").RefObject<FinderCore<FItem, FContext> | null>;
//#endregion
//#region src/react/components/string-match.d.ts
interface StringMatchProps {
  needle: string;
  haystack: string;
  Match?: FinderSearchTermProp;
  Miss?: FinderSearchTermProp;
}
/**
 * Split a string into result segment components .
 */
declare function StringMatch({ needle, haystack, Match, Miss }: StringMatchProps): string | (string | import("react").JSX.Element)[];
//#endregion
export { type AnyFilterRuleDefinition, type FilterOption, type FilterRuleDefinition, Finder, type FinderChangeEvent, type FinderConstructorOptions, type FinderEvent, type FinderFirstUserInteractionEvent, type FinderInitEvent, type FinderOutletProps, type FinderProps, type FinderReadyEvent, type FinderResultGroup, type GroupByRuleDefinition, type RuleDefinition, type RuleEffect, type SearchRuleDefinition, type SortByRuleDefinition, type SortDirection, StringMatch, type StringMatchSegmentProps, StringMatchTester, filterRule, finderRuleset, groupByRule, ruleEffect, searchRule, sortByRule, transformFilterToBoolean, transformFilterToMultiple, transformFilterToSingleValue, useFinder, useFinderRef };