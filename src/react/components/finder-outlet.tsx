import { ElementType, ReactElement } from "react";
import { FinderOutletProps } from "../types/react-types";
import { useFinder } from "../hooks/use-finder";
import { STATUS } from "../../core/core-constants";

type OutletRenderProp<T> = ElementType<T> | ReactElement<T> | Iterable<ReactElement<T>> | string;

interface FinderOutletContainerProps<FItem, FContext> {
    items?: OutletRenderProp<FinderOutletProps<FItem, FContext>["items"]>;
    groups?: OutletRenderProp<FinderOutletProps<FItem, FContext>["groups"]>;
    loading?: OutletRenderProp<FinderOutletProps<FItem, FContext>["loading"]>;
    empty?: OutletRenderProp<FinderOutletProps<FItem, FContext>["empty"]>;
    noMatches?: OutletRenderProp<FinderOutletProps<FItem, FContext>["noMatches"]>;
}
function FinderOutlet<FItem = any, FContext = any>(props: FinderOutletContainerProps<FItem, FContext>) {
    const finder = useFinder();
    if (Object.values(props).length === 0) {
        throw new Error("No render props were found.");
    }

    if (finder.status === STATUS.LOADING || finder.status === STATUS.EMPTY || finder.status === STATUS.NO_MATCHES) {
        const Component = props?.[finder.status];
        if (typeof Component === "function") {
            return <Component context={finder.context as FContext} />;
        }

        return Component ?? null;
    }

    if (finder.status === STATUS.ITEMS && finder.matches.items) {
        const Component = props?.[finder.status];
        if (typeof Component === "function") {
            return <Component items={finder.matches.items} context={finder.context as FContext} />;
        }
        return Component ?? null;
    }

    if (finder.status === STATUS.GROUPS && finder.matches.groups) {
        const Component = props?.[finder.status];
        if (typeof Component === "function") {
            return <Component groups={finder.matches.groups} context={finder.context as FContext} />;
        }

        return Component ?? null;
    }

    return null;
}

export { FinderOutlet };
