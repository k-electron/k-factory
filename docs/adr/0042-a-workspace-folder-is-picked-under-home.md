# 42. A Workspace's folder is picked from the Host's folders under Home, and nothing above it

Ticket 7: the Owner made a Workspace by typing its folder's path, which is slow and easy to get wrong on a phone. The New Workspace dialog now browses the Host's folders instead. Listing the Host's folders to a Device is new: until now the server only ever looked at folders the Owner named. This records how far it may look, and how the picker looks.

## Decision

- **One root, Home.** The server lists folders only under one root, the Owner's home folder on the Host (`folderRoot` in `config.ts`; tests give their own). Every Workspace lives under Home in practice, and the rest of the Host (system folders, other users, mounted drives) has no business reaching a phone, even over the tailnet (PRINCIPLES.md 2).
- **Checked twice, before the disk is touched.** `GET /api/folders?path=` takes an absolute path. It is resolved as written and refused (400) unless it is Home or under it, before anything is read, so `..`, a relative path and a look-alike sibling (`/Users/owner-old`) learn nothing, not even whether they exist. Then its links are followed and the real folder is checked again under Home's own real path, so a link under Home that leads out of it is refused too. Only then is the folder read.
- **Links are followed only inward.** A listing leaves out files, hidden folders (a leading `.`) and any link that leads outside Home or to something that isn't a folder. A link to a folder under Home is listed at the folder it leads to, so a Workspace's folder is always a real one and one folder can't get two Workspaces under two names.
- **Where it opens.** Without a path, the listing is the folder that holds the newest Workspace, or Home when there is none or that folder is gone or outside Home. That is where the next project most likely lives (k-bench #205, where the Owner chose this).
- **Creating is unchanged.** `POST /api/workspaces` still takes a folder that exists anywhere on the Host; only browsing is bound to Home. The picker can only offer folders under Home, and a Workspace made before this, elsewhere, keeps working.
- **The look** is design language §3.11: one folder at a time in the dialog, breadcrumbs from Home, a filter, the folders as rows, and the folder shown is the one picked. Home itself can't be picked. On a phone the dialog fills the screen, since the list needs the height (§2.1).

## Considered Options

- **No root, as k-bench does** (it browses from Home but lists any path, and offers Computer, `/`). Simple, but a Device could then read the names of every folder on the Host. The tailnet already keeps strangers out; the root keeps the listing to what the job needs.
- **The root as the only check, by prefix on the path as written.** A link under Home could then lead anywhere. Following links (`realpath`) and checking again closes that; checking as written first means a path outside Home never reaches the disk at all.
- **Paths relative to Home on the wire.** It would hide the home folder's name from the Device, but the Device already gets every Workspace's absolute folder in the state, and two kinds of path would invite mistakes.
- **Binding creation to Home too.** It would make the API refuse what it accepted yesterday, for no gain: creating a Workspace reveals nothing about the Host's folders.
- **New folders, typed paths with autocomplete and Places**, which k-bench's picker has. Each is its own job; the Owner's ask here is to stop typing a path. Left for later tickets.

## Consequences

- A listing walks one folder per request; a folder with thousands of entries costs one `realpath` per link in it, and none for plain folders.
- macOS may refuse k-factory a protected folder such as Documents or Desktop when it runs as a LaunchAgent. The listing then says "The Host won't let k-factory read that folder" (409), and the picker shows it with Retry. This is checked on the Host at the first real run.
- Checks and reads are separate calls, so a link swapped between them could slip one folder's names out. Only the Owner writes under Home; the window is a few microseconds.
