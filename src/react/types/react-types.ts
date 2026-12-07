/**
 * React-specific types for creating consumer components.
 */

import { ElementType, PropsWithChildren, RefObject } from "react";
import { FinderConstructorOptions, FinderResultGroup } from "../../core/types/core-types";
import { StringMatchSegment } from "../../core/types/string-match-types";
import { FinderCore } from "../../core/finder-core";

export interface FinderProps<FItem, FContext> extends FinderConstructorOptions<FItem, FContext>, PropsWithChildren {
    items: FItem[] | undefined | null;
    controllerRef?: RefObject<FinderCore<FItem, FContext> | null>;
}

export type FinderCoreContextProps = [FinderCore, number];

export interface FinderOutletProps<FItem = any, FContext = any> {
    empty: {
        context: FContext;
    };
    loading: {
        context: FContext;
    };
    noMatches: {
        context: FContext;
    };
    items: {
        items: FItem[];
        context: FContext;
    };
    groups: {
        groups: FinderResultGroup<FItem>[];
        context: FContext;
    };
}

export interface StringMatchSegmentProps {
    segment: StringMatchSegment;
    segmentIndex: number;
}
export type FinderSearchTermProp = keyof HTMLElementTagNameMap | ElementType | ElementType<StringMatchSegmentProps>;
