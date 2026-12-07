import { orderBy } from "lodash";
import { GroupByRuleDefinition, RuleIdentifier } from "./types/rule-types";
import { FinderResultGroup, MixinInjectedDependencies, SerializedGroupByMixin, SortDirection } from "./types/core-types";
import { findOrFail } from "./utils/rule-utils";
import { WARNING_LOCALE } from "./errors/warning-locale";
import { EVENTS } from "./events/event-constants";

interface InitialValues {
    initialGroupBy: string | undefined;
    initialGroupBySortDirection?: SortDirection;
    requireGroup: boolean;
}

class GroupByMixin<FItem> {
    #groupBy;

    requireGroup;

    #groupBySortDirection?: SortDirection;

    #deps;

    constructor({ initialGroupBy, initialGroupBySortDirection, requireGroup }: InitialValues, deps: MixinInjectedDependencies<FItem>) {
        this.#deps = deps;
        if (initialGroupBy) {
            const rule = this.#deps.getRuleBook().rules.groupBy?.[initialGroupBy];
            if (rule) {
                this.#groupBy = rule;
            } else {
                console.warn(WARNING_LOCALE.INITIAL_RULE_NOT_FOUND, { initialGroupBy });
            }
        }
        this.#groupBySortDirection = initialGroupBySortDirection;
        this.requireGroup = requireGroup;
    }

    get activeRule() {
        const defaultRule = this.requireGroup ? Object.values(this.#deps.getRuleBook().rules.groupBy).at(0) : undefined;
        return this.#groupBy ?? defaultRule;
    }

    get hasGroupByRule() {
        return this.activeRule !== undefined;
    }

    get groupBySortDirection() {
        return this.#groupBySortDirection ?? this.activeRule?.defaultGroupSortDirection;
    }

    set(identifier?: RuleIdentifier) {
        if (this.#deps.isDisabled()) {
            return;
        }

        const previousRule = this.#groupBy;

        let rule: GroupByRuleDefinition | undefined;
        const isBlankString = typeof identifier === "string" && identifier.trim() === "";
        if (isBlankString) {
            rule = undefined;
        }
        if (isBlankString === false && identifier !== undefined) {
            rule = findOrFail(this.#deps.getRuleBook().rules.groupBy, identifier);
        }

        // early exit if nothing changed
        if (this.#groupBy === rule) {
            return;
        }

        this.#groupBy = rule;
        this.#groupBySortDirection = undefined;

        this.#deps.touch({
            source: "groupBy",
            event: EVENTS.SET_GROUP_BY,
            current: rule?.id,
            initial: previousRule?.id,
            rule,
        });
    }

    setGroupSortDirection(direction?: SortDirection) {
        const previousValue = this.#groupBySortDirection;
        this.#groupBySortDirection = direction;

        this.#deps.touch({
            source: "groupBy",
            event: EVENTS.SET_GROUP_SORT_BY_DIRECTION,
            current: direction,
            initial: previousValue,
            rule: this.activeRule,
        });
    }

    toggle(identifier: RuleIdentifier) {
        const rule = findOrFail(this.#deps.getRuleBook().rules.groupBy, identifier);
        if (this.activeRule === rule) {
            this.set(undefined);
            return;
        }
        this.set(rule);
    }

    isRuleActive(identifier: RuleIdentifier) {
        return this.activeRule === findOrFail(this.#deps.getRuleBook().rules.groupBy, identifier);
    }

    reset() {
        this.setGroupSortDirection(undefined);
        this.set(undefined);
    }

    setRequireGroup(value: boolean) {
        this.requireGroup = value;
    }

    serialize(): SerializedGroupByMixin {
        return {
            rule: this.activeRule,
            groupBySortDirection: this.groupBySortDirection,
        };
    }

    get api() {
        return {
            rules: this.#deps.getRuleBook().rules.groupBy,
            activeRule: this.activeRule,
            requireGroup: this.requireGroup,
            groupBySortDirection: this.groupBySortDirection,
            set: this.set.bind(this),
            toggle: this.toggle.bind(this),
            setGroupSortDirection: this.setGroupSortDirection.bind(this),
            setRequireGroup: this.setRequireGroup.bind(this),
            test: this.test.bind(this),
            reset: this.reset.bind(this),
        };
    }

    test(identifier: RuleIdentifier, groupBySortDirection?: SortDirection, isAdditive = false) {
        const rule = findOrFail(this.#deps.getRuleBook().rules.groupBy, identifier);
        return this.#deps.testGroups({ groupBy: { rule, groupBySortDirection } }, isAdditive);
    }

    static process<FItem>(options: SerializedGroupByMixin, items: FItem[], context: unknown): FinderResultGroup<FItem>[] {
        // similar to lodash's groupBy, except that it supports multiple keys.
        // If multiple keys are provided, Items may appear in multiple groups.
        const groupObject = items.reduce<Record<string | number, FItem[]>>((acc, item) => {
            const keys = options.rule?.groupFn(item, context);
            if (!keys) {
                return acc;
            }
            const keysAsArray = Array.isArray(keys) ? keys : [keys];
            keysAsArray.forEach((key) => {
                acc[key] ??= [];
                acc[key].push(item);
            });

            return acc;
        }, {});

        // transform the object into a sortable array
        const groups = Object.entries(groupObject).map(([id, items]) => ({
            id,
            items,
        }));

        const hasStickyGroups = options.rule?.sticky !== undefined;
        const orderByCallbacks = [];
        const orderSortDirection = [];
        if (hasStickyGroups && options.rule) {
            const hydratedSticky = typeof options.rule.sticky === "function" ? options.rule.sticky(groups, context) : options.rule.sticky;
            if (hydratedSticky) {
                orderByCallbacks.push(composeStickyGroupOrderCallback(hydratedSticky));
                orderSortDirection.push("asc");
            }
        }

        if (options.rule?.sortGroupFn) {
            orderByCallbacks.push((group: FinderResultGroup<FItem>) => {
                if (options.rule?.sortGroupFn === undefined) {
                    return 0;
                }
                // ensure context is provided to the sort method
                return options.rule.sortGroupFn(group, context);
            });
            orderSortDirection.push(options.groupBySortDirection ?? "asc");
        }

        if (orderByCallbacks.length > 0) {
            const direction = orderSortDirection as SortDirection;
            return orderBy(groups, orderByCallbacks, direction);
        }
        return groups;
    }
}

interface ComposeStickyGroupOrderCallbackOptions {
    header?: string | string[] | undefined;
    footer?: string | string[] | undefined;
}
/**
 * Creates a sorting method for groupBy rule with 'sticky' header/footer groups.
 */
function composeStickyGroupOrderCallback<FItem>({ header, footer }: ComposeStickyGroupOrderCallbackOptions) {
    let stickyHeaderGroupIds: string[] = [];

    if (header !== undefined) {
        if (Array.isArray(header)) {
            stickyHeaderGroupIds = header;
        }
        if (typeof header === "string") {
            stickyHeaderGroupIds = [header];
        }
    }

    let stickyFooterGroupIds: string[] = [];
    if (footer !== undefined) {
        if (Array.isArray(footer)) {
            stickyFooterGroupIds = footer;
        }
        if (typeof footer === "string") {
            stickyFooterGroupIds = [footer];
        }
    }

    return (group: FinderResultGroup<FItem>) => {
        if (stickyHeaderGroupIds.includes(group.id)) {
            const index = stickyHeaderGroupIds.findIndex((groupId) => group.id === groupId);
            const sortOrder = (stickyHeaderGroupIds.length - index) * -1;
            return sortOrder;
        }
        if (stickyFooterGroupIds.includes(group.id)) {
            const index = stickyFooterGroupIds.findIndex((groupId) => group.id === groupId);
            return 1 + index;
        }
        return 0;
    };
}

export { GroupByMixin };
