import { orderBy } from "lodash";
import { RuleIdentifier, SortByRuleDefinition } from "./types/rule-types";
import { MixinInjectedDependencies, SerializedSortByMixin, SortDirection } from "./types/core-types";
import { findOrFail } from "./utils/rule-utils";
import { WARNING_LOCALE } from "./errors/warning-locale";
import { EVENTS } from "./events/event-constants";

const DEFAULT_SORT_ORDER = "asc";
const SORT_CYCLE_ORDER: (SortDirection | undefined)[] = [undefined, "desc", "asc"] as const;

interface InitialValues {
    initialSortBy: string | undefined;
    initialSortDirection?: SortDirection;
}

class SortByMixin<FItem> {
    #sortBy;

    #sortDirection?: SortDirection;

    #deps;

    constructor({ initialSortBy, initialSortDirection }: InitialValues, deps: MixinInjectedDependencies<FItem>) {
        this.#deps = deps;
        if (initialSortBy) {
            const rule = this.#deps.getRuleBook().rules.sortBy?.[initialSortBy];
            if (rule) {
                this.#sortBy = rule;
            } else {
                console.warn(WARNING_LOCALE.INITIAL_RULE_NOT_FOUND, { initialSortBy });
            }
        }
        this.#sortDirection = initialSortDirection;
    }

    get activeRule() {
        const defaultSortByRule = Object.values(this.#deps.getRuleBook().rules.sortBy).at(0);
        return this.#sortBy ?? defaultSortByRule;
    }

    get sortDirection() {
        return this.#sortDirection ?? this.activeRule?.defaultSortDirection ?? DEFAULT_SORT_ORDER;
    }

    get userHasSetSortDirection() {
        return this.#sortDirection !== undefined;
    }

    setSortDirection(incomingSortDirection?: SortDirection) {
        if (this.#deps.isDisabled() || !this.activeRule) {
            return;
        }
        const previousValue = this.#sortDirection;
        this.#sortDirection = incomingSortDirection;
        this.#deps.touch({
            source: "sortBy",
            event: EVENTS.SET_SORT_BY_DIRECTION,
            current: { sortDirection: incomingSortDirection },
            initial: { sortDirection: previousValue },
            rule: this.activeRule,
        });
    }

    cycleSortDirection() {
        const initialIndex = SORT_CYCLE_ORDER.findIndex((direction) => direction === this.#sortDirection);
        if (initialIndex !== -1) {
            const currentIndex = initialIndex + (1 % (SORT_CYCLE_ORDER.length - 1));
            this.setSortDirection(SORT_CYCLE_ORDER[currentIndex]);
        }
    }

    toggleSortDirection() {
        const initialDirection = this.sortDirection;
        if (initialDirection === "desc") {
            this.setSortDirection("asc");
            return;
        }
        this.setSortDirection("desc");
    }

    set(identifier?: RuleIdentifier, incomingSortDirection?: SortDirection) {
        if (this.#deps.isDisabled() || !this.activeRule) {
            return;
        }

        const previousSortDirection = this.#sortDirection;
        const previousRule = this.#sortBy;
        const rule = identifier ? findOrFail(this.#deps.getRuleBook().rules.sortBy, identifier) : undefined;
        this.#sortBy = rule;
        this.#sortDirection = incomingSortDirection;
        this.#deps.touch({
            source: "sortBy",
            event: EVENTS.SET_SORT_BY,
            current: { rule: rule?.id, sortDirection: incomingSortDirection },
            initial: { rule: previousRule?.id, sortDirection: previousSortDirection },
            rule: this.activeRule,
        });
    }

    toggle(identifier: RuleIdentifier) {
        if (this.#deps.isDisabled()) {
            return;
        }
        if (this.isRuleActive(identifier)) {
            this.toggleSortDirection();
            return;
        }
        this.set(identifier);
    }

    isRuleActive(identifier: RuleIdentifier) {
        const rule = this.#deps.getRuleBook().get<SortByRuleDefinition>(identifier);
        return rule.id === this.activeRule?.id;
    }

    reset() {
        this.set(undefined, undefined);
    }

    serialize(): SerializedSortByMixin {
        return {
            rule: this.activeRule,
            sortDirection: this.sortDirection,
        };
    }

    get api() {
        return {
            rules: this.#deps.getRuleBook().rules.sortBy,
            activeRule: this.activeRule,
            sortDirection: this.sortDirection,
            userHasSetSortDirection: this.userHasSetSortDirection,
            set: this.set.bind(this),
            toggle: this.toggle.bind(this),
            isRuleActive: this.isRuleActive.bind(this),
            reset: this.reset.bind(this),
            setSortDirection: this.setSortDirection.bind(this),
            cycleSortDirection: this.cycleSortDirection.bind(this),
            toggleSortDirection: this.toggleSortDirection.bind(this),
        };
    }

    static process<FItem>(options: SerializedSortByMixin, items: FItem[], context: unknown) {
        if (options.rule === undefined) {
            return items;
        }

        const sortFnAsArray = Array.isArray(options.rule.sortFn) ? options.rule.sortFn : [options.rule.sortFn];
        return orderBy(
            items,
            sortFnAsArray.map((fn) => (item: FItem) => fn(item, context)),
            options.sortDirection,
        );
    }
}

export { SortByMixin };
