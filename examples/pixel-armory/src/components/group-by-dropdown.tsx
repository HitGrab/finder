import { useFinder } from "@hitgrab/finder";

function GroupByDropdown() {
    const finder = useFinder();
    const rule = finder.groupBy.rules.rarity_group;

    return (
        <label onChange={() => finder.groupBy.toggle(rule)}>
            <input type="checkbox" checked={finder.groupBy.activeRule === rule} readOnly /> Group by rarity
        </label>
    );
}
export { GroupByDropdown };
