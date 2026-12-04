import { ERROR_LOCALE } from "../errors/error-locale";
import { FinderError } from "../errors/finder-error";
import { HydratedFilterRuleDefinition, FilterRuleWithSingleValue } from "../types/rule-types";

export function SingleFilterHandler(definition: HydratedFilterRuleDefinition & FilterRuleWithSingleValue) {
    return {
        validate(value: unknown) {
            if (definition.strictOptions && Array.isArray(definition.options)) {
                const hasMatchingOptionValue = definition.options.find((option) => {
                    return option.value === value;
                });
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

                if (definition.required && Array.isArray(definition.options) && definition.options.length > 0) {
                    return definition.options.at(0)?.value;
                }
            }
            return value;
        },

        has(value: unknown, optionValue?: any): boolean {
            let composedValue = this.parse(value);

            if (optionValue === undefined) {
                // test if any value is set
                return composedValue !== undefined;
            }

            // test a single option
            const optionToTest = definition.options?.find((option) => {
                if (typeof optionValue === "object" && "value" in optionValue) {
                    return option.value === optionValue.value;
                }
                return option.value === optionValue;
            });
            return optionToTest !== undefined && composedValue === optionToTest.value;
        },

        // eslint-disable-next-line @typescript-eslint/no-useless-default-assignment -- Necessary for consistency with other handlers
        toggle(value: unknown, optionValue: any = undefined, isRequired: boolean) {
            if (value === optionValue && isRequired === false) {
                return undefined;
            }
            return optionValue;
        },

        add(value: unknown, optionValue: any) {
            throw new FinderError(ERROR_LOCALE.ADDING_OPTION_VALUE_TO_NON_MULTIPLE_FILTER, { rule: definition, value, optionValue });
        },

        delete(value: unknown, optionValue?: any) {
            if (optionValue !== undefined) {
                throw new FinderError(ERROR_LOCALE.DELETING_OPTION_VALUE_FROM_NON_MULTIPLE_FILTER, { rule: definition, value, optionValue });
            }
            return undefined;
        },

        isActive(value: unknown) {
            if (definition.required) {
                return true;
            }

            if (value === undefined) {
                return false;
            }

            // Empty strings are considered inactive.
            if (typeof value === "string" && value.trim() === "") {
                return false;
            }
            return true;
        },

        isMatch(item: unknown, value: unknown, context: unknown) {
            return definition.filterFn(item, value, context);
        },
    };
}
