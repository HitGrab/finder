import { ERROR_LOCALE } from "../errors/error-locale";
import { FinderError } from "../errors/finder-error";
import { HydratedFilterRuleDefinition, FilterRuleWithSingleValue, StableFilterOption } from "../types/rule-types";
import { resolveFilterOptionIdentifier } from "../utils/rule-utils";

export function SingleFilterHandler(definition: HydratedFilterRuleDefinition & FilterRuleWithSingleValue) {
    return {
        validate(value: unknown) {
            if (definition.strictOptions && Array.isArray(definition.options)) {
                const hasMatchingOptionValue = definition.options.find((option) => option.value === value);
                if (hasMatchingOptionValue === undefined) {
                    throw new FinderError(ERROR_LOCALE.NO_MATCHING_OPTION_FOUND_WITH_STRICT_OPTIONS, { rule: definition, value });
                }
            }
            return true;
        },

        parse(value: unknown) {
            if (value === undefined) {
                if (definition.defaultValue) {
                    return definition.defaultValue;
                }
                if (definition.required && Array.isArray(definition.options)) {
                    return definition.options.at(0)?.value;
                }
            }
            return value;
        },

        has<FValue>(value: unknown, optionOrValue?: FValue | StableFilterOption<FValue>): boolean {
            const parsedValue = this.parse(value);

            if (optionOrValue === undefined) {
                // test if any value is set
                return parsedValue !== undefined;
            }

            const optionValue = resolveFilterOptionIdentifier(optionOrValue);

            // test a single option
            return parsedValue === optionValue;
        },

        toggle<FValue>(value: unknown, optionOrValue: FValue | StableFilterOption<FValue> | undefined = undefined, isRequired: boolean) {
            const parsedValue = this.parse(value);
            const optionValue = resolveFilterOptionIdentifier(optionOrValue);

            if (parsedValue === optionValue && isRequired === false) {
                return undefined;
            }
            return optionValue;
        },

        add<FValue>(value: unknown, optionOrValue: FValue | StableFilterOption<FValue>) {
            throw new FinderError(ERROR_LOCALE.ADDING_OPTION_VALUE_TO_NON_MULTIPLE_FILTER, { rule: definition, value, optionOrValue });
        },

        delete<FValue>(value: unknown, optionOrValue?: FValue | StableFilterOption<FValue>) {
            if (optionOrValue !== undefined) {
                throw new FinderError(ERROR_LOCALE.DELETING_OPTION_VALUE_FROM_NON_MULTIPLE_FILTER, { rule: definition, value, optionOrValue });
            }
            return undefined;
        },

        isActive(value: unknown) {
            const parsedValue = this.parse(value);

            if (definition.required) {
                return true;
            }

            if (parsedValue === undefined) {
                return false;
            }

            // Empty strings are considered inactive.
            if (typeof parsedValue === "string" && parsedValue.trim() === "") {
                return false;
            }
            return true;
        },

        isMatch(item: unknown, value: unknown, context: unknown) {
            return definition.filterFn(item, value, context);
        },
    };
}
