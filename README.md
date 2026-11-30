# Family Tree (MERN)

MongoDB + Express + React + Node app for building and browsing family trees. Works on desktop and phones.

## Features
- **Many family trees**: "+ New family tree" in the sidebar (tree name + eldest couple).
- **Click / tap** a person to show or hide the family under them.
- **Right-click / long-press** a person for a menu:
  - Add child under this person
  - Edit (name, spouse, gender, note such as "Peri Athai")
  - Show / hide children, expand whole branch
  - Show only this branch (a breadcrumb takes you back up)
  - Delete (removes the person and all descendants)
- **Search people** (Ctrl+K) jumps to and highlights a person.
- Drag to pan, Ctrl + scroll or pinch to zoom, fit to screen.
- Light and dark themes; installable on phones ("Add to Home screen").

## Requirements
- Node.js 18+
- A MongoDB database: MongoDB Atlas (cloud) or a local MongoDB (`mongodb://127.0.0.1:27017`)

## Setup
```bash
npm install              # root (concurrently)
npm run install:all      # server + client dependencies
cp server/.env.example server/.env   # then put your connection string in server/.env
npm run dev              # API on :5000 and React on :5173
```
Open http://localhost:5173

`server/.env` holds the database password and is **not** committed to git.

If port 5000 is already used by another app, run the API on another port and point the client at it.
PowerShell:
```powershell
$env:PORT='5050'; $env:API_PORT='5050'; npm run dev
```

### MongoDB Atlas notes
- In Atlas **Network Access**, allow the IP address of the machine running the server.
- If `mongodb+srv://...` fails with `querySrv ECONNREFUSED` (common on Windows), use the standard
  `mongodb://host1,host2,host3/...` string instead (Atlas: Connect → Drivers → older driver versions).

### Moving data between databases
`server/scripts/migrate.js` copies the `trees` and `people` collections, keeping all IDs:
```bash
cd server
SOURCE_URI="mongodb://127.0.0.1:27017/familytree" TARGET_URI="<atlas uri>" node scripts/migrate.js          # dry run
SOURCE_URI="mongodb://127.0.0.1:27017/familytree" TARGET_URI="<atlas uri>" node scripts/migrate.js --write  # copy
```

## Data model
Database **familytree**:
- `trees`: one document per family tree
- `people`: one document per node, with `treeId`, `parentId` (null for the root), `name`, `spouse`, `gender`, `note`, `order`

## API
| Method | URL | Purpose |
|---|---|---|
| GET | /api/trees | list trees |
| POST | /api/trees | create tree `{name, rootName, rootSpouse}` |
| GET | /api/trees/:id | tree + all people |
| PUT | /api/trees/:id | rename |
| DELETE | /api/trees/:id | delete tree and its people |
| POST | /api/people | add child `{parentId, name, spouse, gender, note}` |
| PUT | /api/people/:id | edit person |
| DELETE | /api/people/:id | delete person and descendants |
