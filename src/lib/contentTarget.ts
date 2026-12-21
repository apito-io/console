/** True when the selection is for the model in the address, or the address names none. */
export const isTargetOf = (target: string, urlModel?: string): boolean =>
  Boolean(target) && (!urlModel || target.toLowerCase() === urlModel.toLowerCase());
