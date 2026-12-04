import { FinderCore } from "./finder-core";
import { DebounceCallbackRegistry } from "./debounce-callback-registry";
import { Tester } from "./tester";
import { FinderConstructorOptions, MixinInjectedDependencies, SnapshotSerializedMixins, EventCallback, FinderStatus } from "./types/core-types";
import { FinderEventName, FinderTouchEvent, FinderInitEvent, FinderChangeEvent, FinderFirstUserInteractionEvent, FinderReadyEvent } from "./types/event-types";
import { RuleDefinition, RuleDictionary, RuleEffect } from "./types/rule-types";
import { isEqual } from "lodash";
import { STATUS } from "./core-constants";
import { FiltersMixin } from "./filters-mixin";
import { GroupByMixin } from "./group-by-mixin";
import { PaginationMixin } from "./pagination-mixin";
import { SearchMixin } from "./search-mixin";
import { SortByMixin } from "./sort-by-mixin";
import { EventEmitter } from "./event-emitter";
import { RuleBook } from "./rules/rule-book";
import { EffectBook } from "./events/effect-book";
import { EVENTS } from "./events/event-constants";
import { finderDictionary } from "./rules/dictionary";

export class FinderImplementation<FItem, FContext = any> {
    #items: FItem[] | null | undefined;

    isReady = false;

    isLoading: boolean;

    disabled: boolean;

    updatedAt: number;

    #hasEmittedFirstUserInteraction = false;

    #ignoreSortByRulesWhileSearchRuleIsActive;

    #ignoreGroupByRulesWhileSearchRuleIsActive;

    #eventEmitter = new EventEmitter<FinderEventName>();

    // Subclasses that extend functionality
    search: SearchMixin<FItem>;
    filters: FiltersMixin;
    sortBy: SortByMixin<FItem>;
    groupBy: GroupByMixin<FItem>;
    pagination: PaginationMixin<FItem>;
    #matches = new Tester<FItem, FContext>();

    context: FContext;

    ruleBook: RuleBook<FItem, FContext>;
    effectBook: EffectBook<FItem, FContext>;

    // return the public API for this Finder instance
    getPublicInterfaceFn;

    resetPaginationOn;

    constructor(
        items: FItem[] | null | undefined,
        {
            rules,
            effects,
            initialSearchTerm,
            initialSortBy,
            initialSortDirection,
            initialGroupBy,
            initialGroupBySortDirection,
            initialFilters,
            context,
            page,
            numItemsPerPage,
            resetPaginationOn = ["sortBy", "groupBy"],
            isLoading,
            disabled,
            requireGroup,
            ignoreSortByRulesWhileSearchRuleIsActive,
            ignoreGroupByRulesWhileSearchRuleIsActive,
            onInit,
            onReady,
            onFirstUserInteraction,
            onChange,
        }: FinderConstructorOptions<FItem, FContext>,
        getInstanceInterfaceFn: () => FinderCore,
    ) {
        this.#items = items;
        this.disabled = !!disabled;
        this.isLoading = !!isLoading;
        this.isReady = !!isLoading === false && Array.isArray(items);
        this.getPublicInterfaceFn = getInstanceInterfaceFn;
        this.updatedAt = Date.now();
        this.context = context as FContext;
        this.#ignoreSortByRulesWhileSearchRuleIsActive = !!ignoreSortByRulesWhileSearchRuleIsActive;
        this.#ignoreGroupByRulesWhileSearchRuleIsActive = !!ignoreGroupByRulesWhileSearchRuleIsActive;
        this.resetPaginationOn = resetPaginationOn;

        this.ruleBook = new RuleBook(rules);
        this.ruleBook.hydrate(items ?? [], context as FContext);

        this.effectBook = new EffectBook(effects);
        this.effectBook.hydrate(items ?? [], context as FContext);

        const debouncerFn = DebounceCallbackRegistry();
        // to maintain a single source of truth, the parent class jealously guards it's state and doles it out to the various mixins.
        const mixinDeps: MixinInjectedDependencies<FItem> = {
            getItems: () => this.items,
            getRuleBook: () => this.ruleBook,
            isLoading: () => this.isLoading,
            isDisabled: () => this.disabled,
            testItems: (serializedMixins: SnapshotSerializedMixins, isAdditive?: boolean) => this.testItems(serializedMixins, isAdditive),
            testGroups: (serializedMixins: SnapshotSerializedMixins, isAdditive?: boolean) => this.testGroups(serializedMixins, isAdditive),
            touch: (event: FinderTouchEvent) => this.#touch(event),
            debouncer: debouncerFn,
        };

        // initialize all mixins with their default values.
        this.search = new SearchMixin({ initialSearchTerm }, mixinDeps);
        this.filters = new FiltersMixin({ initialFilters }, mixinDeps);
        this.sortBy = new SortByMixin({ initialSortBy, initialSortDirection }, mixinDeps);
        this.groupBy = new GroupByMixin({ initialGroupBy, initialGroupBySortDirection, requireGroup: !!requireGroup }, mixinDeps);
        this.pagination = new PaginationMixin({ page, numItemsPerPage }, mixinDeps);

        if (onInit) {
            this.#eventEmitter.on(EVENTS.INIT, onInit);
        }

        if (onChange) {
            this.#eventEmitter.on(EVENTS.CHANGE, onChange);
        }

        if (onFirstUserInteraction) {
            this.#eventEmitter.on(EVENTS.FIRST_USER_INTERACTION, onFirstUserInteraction);
        }

        if (onReady) {
            this.#eventEmitter.on(EVENTS.READY, onReady);
        }
    }

    initEvents() {
        const initPayload: FinderInitEvent = {
            source: "core",
            event: EVENTS.INIT,
            timestamp: Date.now(),
            instance: this.getPublicInterfaceFn(),
        };
        this.#eventEmitter.emit(EVENTS.INIT, initPayload);

        if (this.isReady) {
            const payload: FinderReadyEvent = {
                source: "core",
                event: EVENTS.READY,
                timestamp: Date.now(),
                instance: this.getPublicInterfaceFn(),
            };
            this.#eventEmitter.emit(EVENTS.READY, payload);
        }
    }

    /**
     * Events that reflect a user interaction.
     * e.g: entering a search term or selecting a filter.
     */
    #touch(touchEvent: FinderTouchEvent) {
        // if we're processing effects, don't trigger an endless touch loop.
        if (this.#eventEmitter.isSilenced) {
            return;
        }

        this.emitFirstUserInteraction();

        this.#syncUpdatedAtTimestamp();
        this.#matches.setIsStale(true);
        if (this.resetPaginationOn.includes("change") || this.resetPaginationOn.some((source) => source === touchEvent.source)) {
            this.pagination.reset();
        }

        // transform the internal touch event to a public change event
        const payload: FinderChangeEvent = {
            ...touchEvent,
            timestamp: Date.now(),
            instance: this.getPublicInterfaceFn(),
        };
        this.#eventEmitter.emit(EVENTS.CHANGE, payload);

        // trigger any effects that may be affected by the change to this rule
        this.#eventEmitter.silently(() => {
            if (touchEvent.rule) {
                this.effectBook.onChange(touchEvent.rule, this.getPublicInterfaceFn());
            }
        });
    }

    /** Internal events not triggered by a user action  */
    #systemTouch(touchEvent: FinderTouchEvent) {
        this.#matches.setIsStale(true);
        this.#syncUpdatedAtTimestamp();

        // transform the internal touch event to a public change event
        const changeEvent: FinderChangeEvent = {
            ...touchEvent,
            timestamp: Date.now(),
            instance: this.getPublicInterfaceFn(),
        };
        this.#eventEmitter.emit(touchEvent.event, changeEvent);
    }

    #syncUpdatedAtTimestamp() {
        this.updatedAt = Date.now();
        this.#eventEmitter.emit(EVENTS.SYNC_UPDATED_AT, this.updatedAt);
    }

    emitFirstUserInteraction() {
        if (this.#hasEmittedFirstUserInteraction === false) {
            this.#hasEmittedFirstUserInteraction = true;

            const payload: FinderFirstUserInteractionEvent = {
                source: "core",
                event: EVENTS.FIRST_USER_INTERACTION,
                timestamp: Date.now(),
                instance: this.getPublicInterfaceFn(),
            };
            // emit the public-facing change event
            this.#eventEmitter.emit(EVENTS.FIRST_USER_INTERACTION, payload);
        }
    }

    #emitReady() {
        if (this.isReady === false) {
            this.isReady = true;
            this.#eventEmitter.emit(EVENTS.READY, {
                event: EVENTS.READY,
                timestamp: Date.now(),
            });
        }
    }

    get items() {
        return Array.isArray(this.#items) ? this.#items : [];
    }

    get matches() {
        if (this.#matches.isStale) {
            this.#matches.takeSnapshot({
                items: this.items,
                context: this.context,
                mixins: this.#serializeMixins(),
            });
            this.#matches.setIsStale(false);
        }
        return this.#matches.snapshot;
    }

    testItems(mixins: SnapshotSerializedMixins, isAdditive = false) {
        if (isAdditive) {
            const serializedMixins = { ...this.#serializeMixins(), ...mixins };
            return Tester.testItems({ mixins: serializedMixins, items: this.items, context: this.context });
        }
        return Tester.testItems({ mixins, items: this.items, context: this.context });
    }

    testGroups(mixins: SnapshotSerializedMixins, isAdditive = false) {
        const testedItems = this.testItems(mixins, isAdditive);
        return Tester.groupItems({ items: testedItems, mixins, context: this.context });
    }

    #serializeMixins() {
        const hasActiveSearch = this.search.hasSearchRule && this.search.hasSearchTerm;
        const ignoreSortByRule = hasActiveSearch && this.#ignoreSortByRulesWhileSearchRuleIsActive;
        const ignoreGroupByRule = hasActiveSearch && this.#ignoreGroupByRulesWhileSearchRuleIsActive;

        const serializedMixins: SnapshotSerializedMixins = {};
        if (hasActiveSearch) {
            serializedMixins.search = this.search.serialize();
        }
        if (this.filters.activeRules.length > 0) {
            serializedMixins.filters = this.filters.serialize();
        }
        if (this.pagination.numItemsPerPage) {
            serializedMixins.pagination = this.pagination.serialize();
        }
        if (ignoreSortByRule === false && this.sortBy.activeRule !== undefined) {
            serializedMixins.sortBy = this.sortBy.serialize();
        }
        if (ignoreGroupByRule === false && this.groupBy.activeRule !== undefined) {
            serializedMixins.groupBy = this.groupBy.serialize();
        }
        return serializedMixins;
    }

    get hasMatches() {
        const hasItemMatches = Array.isArray(this.matches.items) && this.matches.items.length > 0;
        const hasGroupMatches = Array.isArray(this.matches.groups) && this.matches.groups.length > 0;
        return hasItemMatches || hasGroupMatches;
    }

    get events() {
        return {
            on: (event: FinderEventName, callback: EventCallback) => this.#eventEmitter.on(event, callback),
            off: (event: FinderEventName, callback: EventCallback) => this.#eventEmitter.off(event, callback),
            silently: (callback: EventCallback) => this.#eventEmitter.silently(callback),
            isSilent: () => this.#eventEmitter.isSilenced,
        };
    }

    getRule(identifier: string | RuleDefinition<FItem>) {
        return this.ruleBook.get(identifier);
    }

    get status(): FinderStatus {
        if (this.isLoading) {
            return STATUS.LOADING;
        }

        if (this.items.length === 0) {
            return STATUS.EMPTY;
        }

        const ignoreGroupByRule = this.#ignoreGroupByRulesWhileSearchRuleIsActive && this.search.hasSearchRule && this.search.hasSearchTerm;
        const hasGroupByRule = this.groupBy.activeRule !== undefined && ignoreGroupByRule === false;

        if (hasGroupByRule && Array.isArray(this.matches.groups) && this.matches.groups.length > 0) {
            return STATUS.GROUPS;
        }

        if (hasGroupByRule === false && Array.isArray(this.matches.items) && this.matches.items.length > 0) {
            return STATUS.ITEMS;
        }

        return STATUS.NO_MATCHES;
    }

    setItems(items: FItem[] | null | undefined) {
        if (isEqual(items, this.#items) === false) {
            const previousValue = this.#items;
            this.#items = items;
            this.ruleBook.hydrate(this.items, this.context);
            this.#systemTouch({
                source: "core",
                event: EVENTS.SET_ITEMS,
                current: items,
                initial: previousValue,
            });
        }
    }

    setIsLoading(value?: boolean) {
        if (!!value !== this.isLoading) {
            const previousValue = this.isLoading;
            this.isLoading = !!value;
            this.#systemTouch({
                source: "core",
                event: EVENTS.SET_IS_LOADING,
                current: !!value,
                initial: previousValue,
            });
            if (this.isLoading === false) {
                this.#emitReady();
            }
        }
    }

    setIsDisabled(value?: boolean) {
        if (!!value !== this.disabled) {
            const previousValue = this.disabled;
            this.disabled = !!value;
            this.#systemTouch({
                source: "core",
                event: EVENTS.SET_IS_DISABLED,
                current: !!value,
                initial: previousValue,
            });
        }
    }

    setRules(definitions?: RuleDefinition<FItem, FContext>[] | Partial<RuleDictionary<FItem, FContext>>) {
        const dictionary = finderDictionary(definitions);
        if (isEqual(dictionary, this.ruleBook.getReferenceDictionary()) === false) {
            this.ruleBook.set(dictionary);
            this.ruleBook.hydrate(this.items, this.context);
        }
    }

    setEffects(effects?: RuleEffect<FItem, FContext>[]) {
        if (effects !== undefined && isEqual(effects, this.effectBook.effects) === false) {
            this.effectBook.setEffects(effects);
            this.effectBook.hydrate(this.items, this.context);
        }
    }

    setContext(context?: FContext) {
        // no value, or identical reference was passed
        if (context === undefined || Object.is(context, this.context)) {
            return;
        }
        const previousValue = this.context;
        if (isEqual(context, previousValue) === false) {
            this.context = context;
            this.ruleBook.hydrate(this.items, this.context);
            this.#systemTouch({
                source: "core",
                event: EVENTS.SET_CONTEXT,
                current: context,
                initial: previousValue,
            });
        }
    }

    toJSON(): Omit<FinderConstructorOptions<FItem>, "rules"> {
        return {
            disabled: this.disabled,
            initialSearchTerm: this.search.searchTerm,
            initialFilters: this.filters.raw,
            page: this.pagination.page,
            numItemsPerPage: this.pagination.numItemsPerPage,
            initialSortBy: this.sortBy.activeRule?.id,
            initialSortDirection: this.sortBy.sortDirection,
            ignoreSortByRulesWhileSearchRuleIsActive: this.#ignoreSortByRulesWhileSearchRuleIsActive,
            ignoreGroupByRulesWhileSearchRuleIsActive: this.#ignoreGroupByRulesWhileSearchRuleIsActive,
            initialGroupBy: this.groupBy.activeRule?.id,
            initialGroupBySortDirection: this.groupBy.groupBySortDirection,
            requireGroup: this.groupBy.requireGroup,
            resetPaginationOn: this.resetPaginationOn,
        };
    }
}
