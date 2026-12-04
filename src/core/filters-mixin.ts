import { AnyFilterRuleDefinition, FilterOption, FilterTestOptions, FilterTestRuleOptions } from "./types/rule-types";
import { MixinInjectedDependencies, SerializedFiltersMixin } from "./types/core-types";
import { uniqBy } from "lodash";
import { findOrFail } from "./utils/rule-utils";
import { makeFilterHandler } from "./filters/filter-handler-factory";
import { EVENTS } from "./events/event-constants";
import { FinderError } from "./errors/finder-error";
import { WARNING_LOCALE } from "./errors/warning-locale";
import { ERROR_LOCALE } from "./errors/error-locale";

interface InitialValues {
    initialFilters: Record<string, any> | undefined;
}
type FilterIdentifier<FValue = never> = string | AnyFilterRuleDefinition<any, FValue>;

class FiltersMixin {
    #rawValues = new Map<string, any>();

    #initialValues = new Map<string, any>();

    #deps;

    constructor({ initialFilters }: InitialValues, deps: MixinInjectedDependencies) {
        if (initialFilters) {
            Object.entries(initialFilters).forEach(([ruleId, value]) => {
                if (deps.getRuleBook().rules.filter?.[ruleId]) {
                    this.#rawValues.set(ruleId, value);
                    this.#initialValues.set(ruleId, value);
                } else {
                    console.warn(WARNING_LOCALE.INITIAL_RULE_NOT_FOUND, { rule: ruleId });
                }
            });
        }

        this.#deps = deps;
    }

    set<FValue>(identifier: FilterIdentifier<FValue>, value?: FValue | FValue[]): void {
        // early exit
        if (this.#deps.isDisabled()) {
            return;
        }

        const rule = findOrFail(this.#deps.getRuleBook().rules.filter, identifier);
        const previousValue = this.get(identifier);

        // empty strings are treated as if a filter is being deleted.
        const isFilterBeingReset = (typeof value === "string" && value.trim() === "") || value === undefined || value === null;
        const transformedFilterValue = isFilterBeingReset ? undefined : value;

        // if the filter value is blank or undefined, the user is removing this filter so we don't need to validate it.
        if (isFilterBeingReset === false) {
            // ensure we have valid data
            makeFilterHandler(rule).validate(transformedFilterValue);
        }

        // early exit if nothing changed
        if (this.#rawValues.has(rule.id) && this.#rawValues.get(rule.id) === transformedFilterValue) {
            return;
        }

        this.#deps.debouncer(rule, () => {
            const initialValue = makeFilterHandler(rule).parse(this.#initialValues.get(rule.id));
            const isResetToInitialValue =
                initialValue !== undefined && transformedFilterValue === makeFilterHandler(rule).parse(this.#initialValues.get(rule.id));
            const isResetToDefaultValue = transformedFilterValue === rule.defaultValue;

            if (isResetToInitialValue || isResetToDefaultValue) {
                this.#rawValues.delete(rule.id);
            } else {
                this.#rawValues.set(rule.id, transformedFilterValue);
            }
            this.#deps.touch({
                source: "filter",
                event: EVENTS.SET_FILTER,
                current: transformedFilterValue,
                initial: previousValue,
                rule,
            });
        });
    }

    get activeRules() {
        return Object.values(this.#deps.getRuleBook().rules.filter).filter((rule) => makeFilterHandler(rule).isActive(this.#rawValues.get(rule.id)));
    }

    get(identifier: FilterIdentifier) {
        const rule = findOrFail(this.#deps.getRuleBook().rules.filter, identifier);
        const value = this.#rawValues.get(rule.id);
        return makeFilterHandler(rule).parse(value);
    }

    has(identifier: FilterIdentifier, optionValue?: any): boolean {
        const rule = findOrFail(this.#deps.getRuleBook().rules.filter, identifier);
        const value = this.#rawValues.get(rule.id);
        return makeFilterHandler(rule).has(value, optionValue);
    }

    add<FValue>(identifier: FilterIdentifier<FValue>, optionValue?: FValue | FilterOption<FValue>): void {
        const rule = findOrFail(this.#deps.getRuleBook().rules.filter, identifier);
        const value = this.#rawValues.get(rule.id);
        this.set(rule, makeFilterHandler(rule).add(value, optionValue));
    }

    delete<FValue>(identifier: FilterIdentifier<FValue>, optionValue?: FValue | FilterOption<FValue>): void {
        const rule = findOrFail(this.#deps.getRuleBook().rules.filter, identifier);
        const value = this.#rawValues.get(rule.id);
        this.set(rule, makeFilterHandler(rule).delete(value, optionValue));
    }

    toggle<FValue>(identifier: FilterIdentifier<FValue>, optionValue?: FValue | FilterOption<FValue>): void {
        const rule = findOrFail(this.#deps.getRuleBook().rules.filter, identifier);
        const value = this.#rawValues.get(rule.id);
        this.set(rule, makeFilterHandler(rule).toggle(value, optionValue, !!rule.required));
    }

    reset() {
        const previousValues = this.values;
        this.#rawValues.clear();
        this.#deps.touch({
            source: "filter",
            event: EVENTS.RESET_FILTERS,
            current: this.values,
            initial: previousValues,
        });
    }

    isRuleActive(identifier: FilterIdentifier) {
        const rule = findOrFail(this.#deps.getRuleBook().rules.filter, identifier);
        const value = this.#rawValues.get(rule.id);
        return makeFilterHandler(rule).isActive(value);
    }

    test(options: FilterTestOptions) {
        // If no data is available, we cannot perform any tests.
        if (this.#deps.isLoading()) {
            return [];
        }

        // Additive tests use the current Finder state.
        if (options.isAdditive) {
            const allRules = Object.values(this.#deps.getRuleBook().rules.filter);
            const rules = uniqBy([...allRules, ...options.rules], "id");
            const values = { ...this.values, ...options.values };
            return this.#deps.testItems({ filters: { rules, values } }, true);
        }
        return this.#deps.testItems({ filters: { rules: options.rules, values: options.values ?? {} } });
    }

    testRule({ rule: identifier, value, ...options }: FilterTestRuleOptions) {
        const rule = findOrFail(this.#deps.getRuleBook().rules.filter, identifier);
        return this.test({
            rules: [rule],
            values: { [rule.id]: value },
            ...options,
        });
    }

    testRuleOptions(identifier: FilterIdentifier, isAdditive?: boolean) {
        // If no data is available, we cannot perform any tests.
        if (this.#deps.isLoading()) {
            return new Map();
        }

        const rule = findOrFail(this.#deps.getRuleBook().rules.filter, identifier);

        if (rule.boolean) {
            const resultMap = new Map<FilterOption | boolean, any[]>();
            resultMap.set(true, this.testRule({ rule, value: true }));
            resultMap.set(false, this.testRule({ rule, value: false }));
            return resultMap;
        }

        if (Array.isArray(rule.options)) {
            const resultMap = new Map<FilterOption | boolean, any[]>();
            rule.options.forEach((option) => {
                let transformedOptionValue;

                if (rule.multiple) {
                    transformedOptionValue = [option.value];
                } else {
                    transformedOptionValue = option.value;
                }

                resultMap.set(option, this.testRule({ rule: rule, value: transformedOptionValue, isAdditive }));
            });
            return resultMap;
        }

        // if the filter is not a boolean and doesn't have defined options, there's nothing to test.
        throw new FinderError(ERROR_LOCALE.TESTING_OPTIONS_ON_RULE_WITH_NO_OPTIONS, rule);
    }

    // return all filter values with default options and type casts applied.
    get values() {
        return Object.values(this.#deps.getRuleBook().rules.filter).reduce<Record<string, any>>((acc, rule) => {
            acc[rule.id] = this.get(rule);
            return acc;
        }, {});
    }

    get raw() {
        return Object.fromEntries(this.#rawValues.entries());
    }

    serialize(): SerializedFiltersMixin {
        return {
            rules: Object.values(this.#deps.getRuleBook().rules.filter),
            values: this.values,
        };
    }

    get api() {
        return {
            values: this.values,
            raw: this.raw,
            rules: this.#deps.getRuleBook().rules.filter,
            activeRules: this.activeRules,
            isActive: this.isRuleActive.bind(this),
            get: this.get.bind(this),
            add: this.add.bind(this),
            has: this.has.bind(this),
            toggle: this.toggle.bind(this),
            set: this.set.bind(this),
            delete: this.delete.bind(this),
            reset: this.reset.bind(this),
            test: this.test.bind(this),
            testRule: this.testRule.bind(this),
            testRuleOptions: this.testRuleOptions.bind(this),
        };
    }

    static process<FItem>(options: SerializedFiltersMixin, items: FItem[], context: any) {
        const activeRules = options.rules.filter((rule) => makeFilterHandler(rule).isActive(options.values[rule.id]));
        if (activeRules.length === 0) {
            return items;
        }
        return items.filter((item) => activeRules.every((rule) => makeFilterHandler(rule).isMatch(item, options.values[rule.id], context)));
    }
}

export { FiltersMixin };
