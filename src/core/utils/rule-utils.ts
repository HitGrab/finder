import { FilterRuleDefinition, RuleDefinition } from "@hitgrab/finder";
import {
    FilterRuleWithBooleanValue,
    FilterRuleWithMultipleValues,
    FilterRuleWithSingleValue,
    GroupByRuleDefinition,
    HydratedFilterRuleDefinition,
    RuleDictionary,
    RuleIdentifier,
    SearchRuleDefinition,
    SortByRuleDefinition,
    StableFilterOption,
} from "../types/rule-types";
import { ERROR_LOCALE } from "../errors/error-locale";

type FilterRuleUnion<FItem> = FilterRuleWithSingleValue<FItem> | FilterRuleWithMultipleValues<FItem> | FilterRuleWithBooleanValue<FItem>;

function isValidObject(value: unknown): value is RuleDefinition {
    return value !== null && typeof value === "object";
}
export function isSortByRuleDefinition<FItem>(rule: RuleDefinition): rule is SortByRuleDefinition<FItem> {
    return isValidObject(rule) && "sortFn" in rule;
}

export function isSearchRuleDefinition<FItem>(rule: RuleDefinition): rule is SearchRuleDefinition<FItem> {
    return isValidObject(rule) && "searchFn" in rule;
}

export function isFilterRuleDefinition<FItem>(rule: RuleDefinition): rule is FilterRuleUnion<FItem> {
    return isValidObject(rule) && "filterFn" in rule;
}

export function isFilterRuleDefinitionWithHydratedOptions(rule: unknown): rule is HydratedFilterRuleDefinition {
    return isValidObject(rule) && isFilterRuleDefinition(rule) && typeof rule.options !== "function";
}

export function isGroupByRuleDefinition<FItem>(rule: RuleDefinition): rule is GroupByRuleDefinition<FItem> {
    return isValidObject(rule) && "groupFn" in rule;
}

export function isBooleanFilterRuleDefinition<FItem>(rule: FilterRuleDefinition): rule is FilterRuleWithBooleanValue<FItem> {
    return rule.boolean === true;
}
export function isMultipleFilterRuleDefinition<FItem>(rule: FilterRuleDefinition): rule is FilterRuleWithMultipleValues<FItem> {
    return rule.multiple === true;
}

export function isSingleValueFilterRuleDefinition<FItem>(rule: FilterRuleDefinition): rule is FilterRuleWithSingleValue<FItem> {
    return rule.multiple !== true && rule.boolean !== true;
}

export function flattenDictionary<FItem, FContext>(dictionary: RuleDictionary<FItem, FContext>): RuleDefinition<FItem, FContext>[] {
    return Object.values(dictionary).reduce((acc, group) => {
        return [...acc, ...Object.values(group)];
    }, []);
}

export function findOrFail<T extends RuleDefinition>(ruleGroup: Record<string, T>, identifier: RuleIdentifier) {
    const ruleId = typeof identifier === "string" ? identifier : identifier.id;
    if (ruleId === undefined) {
        throw new Error("Could not resolve identifier.");
    }
    const rule = ruleGroup[ruleId];
    if (!rule) {
        throw new Error(ERROR_LOCALE.RULE_NOT_FOUND);
    }
    return rule;
}

export function resolveFilterOptionIdentifier(optionOrValue: any | StableFilterOption) {
    return typeof optionOrValue === "object" && optionOrValue !== null && "_finderOption" in optionOrValue && "value" in optionOrValue
        ? optionOrValue.value
        : optionOrValue;
}
