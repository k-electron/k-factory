import { createContext } from "react";
import type { HostView } from "../api";
import { HOST_FOUND } from "../hostLink";

/**
 * Whether the Host can be reached, for every page notice (ticket 171): the Host notice shows
 * from it, and every other notice yields to it.
 */
export const HostContext = createContext<HostView>({ ...HOST_FOUND, retry: () => {} });
