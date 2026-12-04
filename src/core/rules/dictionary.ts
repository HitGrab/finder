import { keyBy } from "lodash";

import { RuleDefinition, RuleDictionary } from "../types/rule-types";
import { isFilterRuleDefinition, isGroupByRuleDefinition, isSearchRuleDefinition, isSortByRuleDefinition } from "../utils/rule-utils";
import { FinderError } from "../errors/finder-error";
import { ERROR_LOCALE } from "../errors/error-locale";

export const BLANK_DICTIONARY = {
    search: undefined,
    filter: {},
    sortBy: {},
    groupBy: {},
};

export function finderDictionary<FItem, FContext = any>(rules?: RuleDefinition<FItem, FContext>[] | Partial<RuleDictionary>): RuleDictionary<FItem, FContext> {
    if (rules === undefined) {
        return BLANK_DICTIONARY;
    }

    if (Array.isArray(rules)) {
        const filterIds = new Set();
        const validators = [isSearchRuleDefinition, isFilterRuleDefinition, isSortByRuleDefinition, isGroupByRuleDefinition];
        rules?.forEach((rule) => {
            if (rule.id === undefined && isSearchRuleDefinition(rule) === false) {
                throw new FinderError(ERROR_LOCALE.INVALID_RULE_WITHOUT_ID, rule);
            }
            if (validators.some((validator) => validator(rule)) === false) {
                throw new FinderError(ERROR_LOCALE.INVALID_RULE_SHAPE, rule);
            }
            if (rule.id) {
                if (filterIds.has(rule.id)) {
                    throw new FinderError(ERROR_LOCALE.INVALID_RULE_DUPLICATE, rule);
                }
                filterIds.add(rule.id);
            }
        });

        return {
            search: rules.find(isSearchRuleDefinition),
            filter: keyBy(rules?.filter(isFilterRuleDefinition), "id"),
            sortBy: keyBy(rules?.filter(isSortByRuleDefinition), "id"),
            groupBy: keyBy(rules?.filter(isGroupByRuleDefinition), "id"),
        } as const satisfies RuleDictionary<FItem, FContext>;
    }

    return {
        ...BLANK_DICTIONARY,
        ...rules,
    } as RuleDictionary<FItem, FContext>;
}
