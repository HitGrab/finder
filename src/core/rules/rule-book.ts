import { FINDER_OPTION_SYMBOL } from "../core-constants";
import { ERROR_LOCALE } from "../errors/error-locale";
import { FinderError } from "../errors/finder-error";
import { HydratedFilterRuleDefinition, HydratedRuleDictionary, RuleDefinition, RuleDictionary } from "../types/rule-types";
import { finderDictionary, BLANK_DICTIONARY } from "./dictionary";

export class RuleBook<FItem = any, FContext = any> {
    #referenceDictionary: RuleDictionary;
    rules: HydratedRuleDictionary;

    constructor(definitions?: RuleDefinition<FItem, FContext>[] | Partial<RuleDictionary<FItem, FContext>>) {
        this.#referenceDictionary = finderDictionary(definitions);
        this.rules = BLANK_DICTIONARY as HydratedRuleDictionary;
    }

    hydrate(items: FItem[], context: FContext) {
        this.rules = {
            ...BLANK_DICTIONARY,
            search: this.#referenceDictionary.search,
            filter: Object.entries(this.#referenceDictionary.filter).reduce<Record<string, HydratedFilterRuleDefinition>>((acc, [id, rule]) => {
                const options = typeof rule.options === "function" ? rule.options({ items, context }) : rule.options;
                const stableOptions = options?.map((option) => ({
                    ...option,
                    _finderOption: FINDER_OPTION_SYMBOL,
                }));
                acc[id] = {
                    ...rule,
                    _isHydrated: true,
                    boolean: !!rule.boolean,
                    multiple: !!rule.multiple,
                    strictOptions: rule.strictOptions ?? true,
                    required: !!rule.required,
                    options: stableOptions,
                };
                return acc;
            }, {}),
            sortBy: this.#referenceDictionary.sortBy,
            groupBy: this.#referenceDictionary.groupBy,
        };
    }

    has(identifier: string | RuleDefinition) {
        return this.get(identifier, false) !== undefined;
    }

    get<T extends RuleDefinition, E = undefined>(identifier: string | RuleDefinition, throwOnError?: E): T;
    get<T extends RuleDefinition, E = true>(identifier: string | RuleDefinition, throwOnError: E): T | undefined;
    get<T extends RuleDefinition, E = boolean>(identifier: string | RuleDefinition, throwOnError: E): T | undefined {
        const requestedRuleId = typeof identifier === "object" ? identifier.id : identifier;

        let rule: RuleDefinition | undefined;
        if (requestedRuleId === undefined || this.rules.search?.id === requestedRuleId) {
            rule = this.rules.search;
        } else if (Object.hasOwn(this.rules.filter, requestedRuleId)) {
            rule = this.rules.filter[requestedRuleId];
        } else if (Object.hasOwn(this.rules.sortBy, requestedRuleId)) {
            rule = this.rules.sortBy[requestedRuleId];
        } else if (Object.hasOwn(this.rules.groupBy, requestedRuleId)) {
            rule = this.rules.groupBy[requestedRuleId];
        }

        if (rule === undefined) {
            if (throwOnError) {
                throw new FinderError(ERROR_LOCALE.RULE_NOT_FOUND, { identifier });
            }
            return undefined;
        }
        return rule as T;
    }

    set(definitions: RuleDefinition[] | RuleDictionary) {
        this.#referenceDictionary = Array.isArray(definitions) ? finderDictionary(definitions) : definitions;
    }

    getReferenceDictionary() {
        return this.#referenceDictionary;
    }

    get api() {
        return {
            ...this.rules,
            get: this.get.bind(this.rules),
            has: this.has.bind(this.rules),
        };
    }
}
