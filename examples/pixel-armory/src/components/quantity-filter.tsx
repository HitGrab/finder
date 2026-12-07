import { useFinder } from "@hitgrab/finder";

function QuantityFilter() {
    const finder = useFinder();
    const rule = finder.filters.rules.has_quantity;

    return (
        <label onChange={() => finder.filters.toggle(rule)}>
            <input type="checkbox" checked={finder.filters.has(rule)} readOnly /> Only owned items
        </label>
    );
}

export { QuantityFilter };
