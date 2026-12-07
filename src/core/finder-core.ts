import { FinderImplementation } from "./finder-implementation";
import { FinderConstructorOptions, SnapshotSerializedMixins } from "./types/core-types";
import { RuleDefinition, RuleDictionary, RuleEffect } from "./types/rule-types";

/**
 * This thin wrapper around FinderCoreImplementation defines the mixin interfaces and hides private methods.
 */
class FinderCore<FItem = any, FContext = any> {
    #finder: FinderImplementation<FItem, FContext>;

    constructor(items: FItem[] | null | undefined, options: FinderConstructorOptions<FItem, FContext>) {
        const getInterfaceInstanceFn = () => this;
        this.#finder = new FinderImplementation(items, options, getInterfaceInstanceFn);
        this.#finder.initEvents();
    }

    get items() {
        return this.#finder.items;
    }

    get context() {
        return this.#finder.context;
    }

    get isLoading() {
        return this.#finder.isLoading;
    }

    get disabled() {
        return this.#finder.disabled;
    }

    get status() {
        return this.#finder.status;
    }

    get updatedAt() {
        return this.#finder.updatedAt;
    }

    get events() {
        return this.#finder.events;
    }

    /**
     * Mixin interfaces
     */
    get matches() {
        return this.#finder.matches;
    }

    get search() {
        return this.#finder.search.api;
    }

    get filters() {
        return this.#finder.filters.api;
    }

    get sortBy() {
        return this.#finder.sortBy.api;
    }

    get groupBy() {
        return this.#finder.groupBy.api;
    }

    get pagination() {
        return this.#finder.pagination.api;
    }

    get rules() {
        return this.#finder.ruleBook.rules;
    }

    getRule<T extends RuleDefinition>(identifier: string | RuleDefinition) {
        return this.#finder.ruleBook.get<T>(identifier);
    }
    hasRule(identifier: string | RuleDefinition) {
        return this.#finder.ruleBook.has(identifier);
    }

    /**
     * Mutators
     */

    setItems(items: FItem[] | null | undefined) {
        return this.#finder.setItems(items);
    }

    setIsLoading(value?: boolean) {
        return this.#finder.setIsLoading(value);
    }

    setIsDisabled(value?: boolean) {
        return this.#finder.setIsDisabled(value);
    }

    setRules(definitions?: RuleDefinition<FItem, FContext>[] | Partial<RuleDictionary<FItem, FContext>>) {
        return this.#finder.setRules(definitions);
    }

    setEffects(effects?: RuleEffect<FItem>[]) {
        return this.#finder.setEffects(effects);
    }

    setContext(context?: FContext) {
        return this.#finder.setContext(context);
    }

    /**
     * Utils
     */

    test(mixins: SnapshotSerializedMixins, isAdditive = false) {
        return this.#finder.testItems(mixins, isAdditive);
    }

    toJSON() {
        return this.#finder.toJSON();
    }
}

export { FinderCore };
