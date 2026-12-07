import { ERROR_LOCALE } from "../errors/error-locale";
import { FinderError } from "../errors/finder-error";
import { HydratedFilterRuleDefinition, FilterRuleWithBooleanValue, StableFilterOption } from "../types/rule-types";

export function BooleanFilterHandler<FItem, FValue>(definition: HydratedFilterRuleDefinition<FItem, FValue> & FilterRuleWithBooleanValue<FItem, FValue>) {
    return {
        validate(value: unknown) {
            if (value !== undefined && typeof value !== "boolean") {
                throw new FinderError(ERROR_LOCALE.SETTING_BOOLEAN_FILTER_WITHOUT_BOOLEAN_VALUE, { rule: definition, value });
            }
            return true;
        },

        parse(value: unknown) {
            if (value === undefined) {
                if (definition.required) {
                    return true;
                }
                if (definition.defaultValue !== undefined) {
                    return definition.defaultValue;
                }
                return false;
            }

            // reject invalid shapes
            if (typeof value !== "boolean") {
                return false;
            }
            return value;
        },

        has(value: unknown) {
            return !!this.parse(value);
        },

        toggle(value: unknown, optionOrValue: FValue | StableFilterOption<FValue> | undefined = undefined) {
            if (optionOrValue !== undefined) {
                throw new FinderError(ERROR_LOCALE.TOGGLING_BOOLEAN_FILTER_WITH_UNUSED_VALUE, { rule: definition, value });
            }
            const parsedValue = this.parse(value);
            return !parsedValue;
        },

        add(value: unknown, optionOrValue: FValue | StableFilterOption<FValue> | undefined = undefined) {
            throw new FinderError(ERROR_LOCALE.ADDING_OPTION_VALUE_TO_NON_MULTIPLE_FILTER, { rule: definition, value, optionOrValue });
        },

        delete(value: unknown, optionOrValue: FValue | StableFilterOption<FValue> | undefined = undefined) {
            if (optionOrValue !== undefined) {
                throw new FinderError(ERROR_LOCALE.DELETING_OPTION_VALUE_FROM_NON_MULTIPLE_FILTER, { rule: definition, value, optionOrValue });
            }
            return undefined;
        },

        isMatch(item: FItem, value: FValue, context: unknown) {
            return definition.filterFn(item, value, context);
        },
    };
}
