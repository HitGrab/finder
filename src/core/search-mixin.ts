import { sequentialCharacterSearchAlgorithm } from "./search/sequential-character-search-algorithm";
import { MixinInjectedDependencies, SearchRuleSuggestion, SerializedSearchMixin } from "./types/core-types";
import { partition } from "lodash";
import { RuleIdentifier } from "./types/rule-types";
import { WARNING_LOCALE } from "./errors/warning-locale";
import { FinderError } from "./errors/finder-error";
import { ERROR_LOCALE } from "./errors/error-locale";
import { EVENTS } from "./events/event-constants";

interface InitialValues {
    initialSearchTerm: string | undefined;
}

class SearchMixin<FItem> {
    searchTerm = "";

    #deps;

    constructor({ initialSearchTerm }: InitialValues, deps: MixinInjectedDependencies<FItem>) {
        this.#deps = deps;
        if (initialSearchTerm && deps.getRuleBook().rules.search === undefined) {
            console.warn(WARNING_LOCALE.INITIAL_SEARCH_RULE_NOT_FOUND, { initialSearchTerm });
        }
        this.searchTerm = initialSearchTerm ?? "";
    }

    get activeRule() {
        return this.#deps.getRuleBook().rules.search;
    }

    get hasSearchRule() {
        return this.activeRule !== undefined;
    }

    get hasSearchTerm() {
        return this.searchTerm !== "";
    }

    get suggestedFilters() {
        const suggestions: SearchRuleSuggestion[] = [];
        const activeRule = this.activeRule;
        if (this.hasSearchTerm && activeRule?.suggestFiltersFrom) {
            const allFilterRules = Object.values(this.#deps.getRuleBook().rules.filter);
            const ruleSourceAsArray = Array.isArray(activeRule.suggestFiltersFrom) ? activeRule.suggestFiltersFrom : [activeRule.suggestFiltersFrom];
            const ruleHaystack = ruleSourceAsArray.map((identifier) => {
                const rule = allFilterRules.find((row) => {
                    if (typeof identifier === "string") {
                        return row.id === identifier;
                    }
                    return identifier.id === row.id;
                });
                if (rule === undefined) {
                    throw new FinderError(ERROR_LOCALE.RULE_NOT_FOUND, { rule });
                }
                return rule;
            });

            const [rulesWithOptions, rulesWithoutOptions] = partition(ruleHaystack, (rule) => rule.options !== undefined && rule.options.length > 0);
            rulesWithOptions.forEach((rule) => {
                if (rule.options && rule.options.length > 0) {
                    const optionMatches = sequentialCharacterSearchAlgorithm(
                        {
                            searchTerm: this.searchTerm,
                            rule: {
                                searchFn: (option) => option.label,
                            },
                        },
                        rule.options ?? [],
                    );
                    if (optionMatches.length > 0) {
                        suggestions.push({
                            rule,
                            optionMatches,
                        });
                    }
                }
            });

            if (rulesWithoutOptions.length > 0) {
                sequentialCharacterSearchAlgorithm(
                    {
                        searchTerm: this.searchTerm,
                        rule: {
                            searchFn: (rule) => rule.label,
                        },
                    },
                    rulesWithoutOptions,
                ).forEach((rule) => {
                    suggestions.push({ rule });
                });
            }
        }
        return suggestions;
    }

    isRuleActive(identifier: RuleIdentifier) {
        const rule = this.#deps.getRuleBook().get(identifier);
        return rule.id === this.activeRule?.id;
    }

    setSearchTerm(value: string) {
        const rule = this.activeRule;
        if (!rule) {
            throw new FinderError(ERROR_LOCALE.NO_SEARCH_RULE_SET);
        }

        if (typeof value !== "string") {
            throw new FinderError(ERROR_LOCALE.INVALID_SEARCH_TERM_TYPE);
        }

        if (this.#deps.isDisabled()) {
            return;
        }

        const previousValue = this.searchTerm;
        this.searchTerm = value;

        // early exit if nothing changed
        if (previousValue === value) {
            return;
        }

        this.#deps.debouncer(rule, () => {
            this.#deps.touch({
                source: "search",
                event: EVENTS.SET_SEARCH_TERM,
                current: value,
                initial: previousValue,
                rule,
            });
        });
    }

    reset() {
        if (this.#deps.isDisabled()) {
            return;
        }
        const previousValue = this.searchTerm;
        this.searchTerm = "";
        this.#deps.touch({
            source: "search",
            event: EVENTS.RESET_SEARCH_TERM,
            current: "",
            initial: previousValue,
            rule: this.activeRule,
        });
    }

    serialize(): SerializedSearchMixin {
        return {
            searchTerm: this.searchTerm,
            rule: this.activeRule,
        };
    }

    test(searchTerm: string, isAdditive = false) {
        return this.#deps.testItems(
            {
                search: {
                    searchTerm,
                    rule: this.activeRule,
                },
            },
            isAdditive,
        );
    }

    get api() {
        return {
            activeRule: this.activeRule,
            searchTerm: this.searchTerm,
            suggestedFilters: this.suggestedFilters,
            hasSearchTerm: this.hasSearchTerm,
            hasSearchRule: this.hasSearchRule,
            setSearchTerm: this.setSearchTerm.bind(this),
            reset: this.reset.bind(this),
            test: this.test.bind(this),
        };
    }

    static process<FItem>(options: SerializedSearchMixin, items: FItem[], context: unknown) {
        if (options.rule === undefined) {
            throw new FinderError(ERROR_LOCALE.NO_SEARCH_RULE_SET);
        }
        if (options.searchTerm === "") {
            return items;
        }

        return sequentialCharacterSearchAlgorithm(options, items, context);
    }
}

export { SearchMixin };
