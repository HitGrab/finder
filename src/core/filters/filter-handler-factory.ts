import { ERROR_LOCALE } from "../errors/error-locale";
import { FinderError } from "../errors/finder-error";
import { HydratedFilterRuleDefinition } from "../types/rule-types";
import { isMultipleFilterRuleDefinition, isBooleanFilterRuleDefinition, isSingleValueFilterRuleDefinition } from "../utils/rule-utils";
import { BooleanFilterHandler } from "./boolean-filter-handler";
import { MultipleFilterHandler } from "./multiple-filter-handler";
import { SingleFilterHandler } from "./single-filter-handler";

export function makeFilterHandler(definition: HydratedFilterRuleDefinition) {
    if (isMultipleFilterRuleDefinition(definition)) {
        return MultipleFilterHandler(definition);
    }
    if (isBooleanFilterRuleDefinition(definition)) {
        return BooleanFilterHandler(definition);
    }
    if (isSingleValueFilterRuleDefinition(definition)) {
        return SingleFilterHandler(definition);
    }
    throw new FinderError(ERROR_LOCALE.INVALID_RULE_SHAPE, { definition });
}
