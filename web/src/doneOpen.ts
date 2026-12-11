export function isDoneOpen(_workspaceId: string, _line: string): boolean {
  return false;
}
export function useDoneOpen(_workspaceId: string, _line: string): boolean {
  return false;
}
export function setDoneOpen(_workspaceId: string, _line: string, _open: boolean): void {}
export function forgetDoneOpenOfMissing(
  _workspaces: ReadonlySet<string>,
  _lines: ReadonlySet<string>,
): void {}
