import { FinderCore } from "../finder-core";
import { finderDictionary } from "../rules/dictionary";
import { objectItems } from "./test-constants";
import { MockObjectItem } from "./test-types";

describe("Dictionary", () => {
    test("Dictionary factory", () => {
        const rules = finderDictionary<MockObjectItem>([
            {
                searchFn: (item) => item.name,
            },
            {
                id: "filter_name",
                filterFn: (item, value) => item.name === value,
            },
            {
                id: "expiry",
                sortFn: (item) => item.daysUntilExpiryDate,
            },
        ]);
        expect(Object.keys(rules)).toEqual(["search", "filter", "sortBy", "groupBy"]);
        expect(rules.filter.filter_name?.id).toEqual("filter_name");
    });

    test("Finder accepts dictionaries", () => {
        const rules = finderDictionary([
            {
                id: "rule_one",
                filterFn: () => true,
            },
            {
                id: "rule_two",
                filterFn: () => true,
            },
        ]);
        const finder = new FinderCore(objectItems, { rules });
        expect(finder.hasRule("rule_one")).toBe(true);
    });
});
