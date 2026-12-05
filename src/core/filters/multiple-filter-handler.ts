import { ERROR_LOCALE } from "../errors/error-locale";
import { FinderError } from "../errors/finder-error";
import { HydratedFilterRuleDefinition, FilterRuleWithMultipleValues, StableFilterOption } from "../types/rule-types";
import { resolveFilterOptionIdentifier } from "../utils/rule-utils";

export function MultipleFilterHandler(definition: HydratedFilterRuleDefinition & FilterRuleWithMultipleValues) {
    return {
        validate(value: unknown) {
            if (value !== undefined && Array.isArray(value) === false) {
                throw new FinderError(ERROR_LOCALE.SETTING_MULTIPLE_FILTER_WITHOUT_ARRAY, { rule: definition, value });
            }
            if (definition.strictOptions && Array.isArray(definition.options) && Array.isArray(value)) {
                const hasMatchingOptionValues = value.every((row) => {
                    return definition.options?.some((option) => option.value === row);
                });
                if (hasMatchingOptionValues === false) {
                    throw new FinderError(ERROR_LOCALE.NO_MATCHING_OPTION_FOUND_WITH_STRICT_OPTIONS, { rule: definition, value });
                }
            }
            return true;
        },

        parse(value: unknown) {
            if (value === undefined) {
                if (Array.isArray(definition.defaultValue)) {
                    return definition.defaultValue;
                }

                if (definition.required && Array.isArray(definition.options) && definition.options.length > 0) {
                    return [definition.options.at(0)?.value];
                }
                return [];
            }
            if (Array.isArray(value)) {
                return value;
            }
            throw new FinderError(ERROR_LOCALE.SETTING_MULTIPLE_FILTER_WITHOUT_ARRAY, { rule: definition, value });
        },

        has<FValue>(value: unknown, optionOrValue?: FValue | StableFilterOption<FValue>): boolean {
            const parsedValue = this.parse(value);

            if (Array.isArray(parsedValue)) {
                // test if any value is set
                if (optionOrValue === undefined) {
                    return parsedValue.length > 0;
                }

                // if an array was passed, recursively ensure every requirement is met
                if (Array.isArray(optionOrValue)) {
                    return optionOrValue.every((row) => {
                        return parsedValue.includes(resolveFilterOptionIdentifier(row));
                    });
                }

                const optionValue = resolveFilterOptionIdentifier(optionOrValue);
                return parsedValue.some((row) => row === optionValue);
            }

            return parsedValue === resolveFilterOptionIdentifier(optionOrValue);
        },

        toggle<FValue>(value: unknown, optionOrValue: FValue | StableFilterOption<FValue> | undefined = undefined) {
            const parsedValue = this.parse(value);
            const optionValue = resolveFilterOptionIdentifier(optionOrValue);

            if (Array.isArray(parsedValue) === false) {
                throw new FinderError(ERROR_LOCALE.SETTING_MULTIPLE_FILTER_WITHOUT_ARRAY, { rule: definition, value: parsedValue });
            }
            if (optionValue === undefined) {
                throw new FinderError(ERROR_LOCALE.TOGGLING_OPTION_WITHOUT_PASSING_OPTION, { rule: definition });
            }
            if (definition.options === undefined) {
                throw new FinderError(ERROR_LOCALE.TOGGLING_OPTION_ON_RULE_WITH_NO_OPTIONS, { rule: definition, optionValue });
            }

            if (parsedValue.includes(optionValue)) {
                return [...parsedValue.filter((row) => row !== optionValue)];
            }

            return [...parsedValue, optionValue];
        },

        add(value: unknown, optionOrValue: any) {
            const parsedValue = this.parse(value);
            const optionValue = resolveFilterOptionIdentifier(optionOrValue);

            if (optionOrValue === undefined) {
                throw new FinderError(ERROR_LOCALE.ADDING_OPTION_TO_MULTIPLE_FILTER_WITHOUT_OPTION_VALUE, { rule: definition, optionValue });
            }

            // don't duplicate entries
            if (parsedValue.includes(optionValue)) {
                return parsedValue;
            }
            return [...parsedValue, optionValue];
        },

        delete(value: unknown, optionOrValue?: any) {
            if (optionOrValue === undefined) {
                return undefined;
            }

            const optionValue = resolveFilterOptionIdentifier(optionOrValue);
            return this.parse(value).filter((row) => row !== optionValue);
        },

        isActive(value: unknown) {
            const parsedValue = this.parse(value);
            if (definition.required) {
                return true;
            }

            return parsedValue.length > 0;
        },

        isMatch(item: any, value: unknown, context: unknown) {
            if (Array.isArray(value)) {
                return value.some((value: any) => definition.filterFn(item, value, context));
            }
            return false;
        },
    };
}
