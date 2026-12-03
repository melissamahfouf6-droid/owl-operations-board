# Operations Board

An Odoo 19 addon that puts a live operations board inside the web client. The screen is an OWL 2 client action. It reads and writes `ops.work.item` through the ORM, so a stage change, a new item, and a blocker reason all go through the same server checks as the form view.

## What you can do

Open **Operations**, then **Board**. The strip shows active items, overdue items, blocked items, and the completion rate for the current search, assignee, and priority. Stage chips narrow the columns without changing that strip.

Each card shows the reference, priority, assignee, SLA, tags, and the blocker when there is one. **Start**, **Complete**, **Mark ready**, and **Resume** call `set_stage` on the server. **Block** opens the drawer, because a blocked item cannot be saved without a reason. **New item** creates a record through `orm.create`. The standard list and form stay available under **Work items** for supervisors who want the classic views.

Deadlines are stored in UTC and shown in the browser’s time zone. An item is overdue when the deadline has passed and the stage is not Done. Marking it done clears the blocker and the overdue flag.

## Model

`ops.work.item` keeps a reference from the sequence `OPS/YEAR/0001`, a priority, a stage (`backlog`, `ready`, `in_progress`, `blocked`, `done`), an internal assignee, an SLA deadline, a blocker reason, tags, and a note.

Server rules:

- A blocked item with an empty reason is rejected on create, write, and `set_stage`.
- Leaving the blocked stage clears the reason.
- A portal user cannot be the assignee.
- `board_kpis(domain)` returns the strip counts for that domain.

Operators can read, create, and update items in their companies. They cannot delete them. Supervisors can. A record rule hides items from other companies. Tags are readable by operators and editable by supervisors.

## OWL structure

The client action tag is `owl_operations_board`. Assets are listed under `web.assets_backend` in `__manifest__.py`: the SCSS file, every JS module, and the XML templates. Odoo compiles that bundle the first time the backend loads. While changing the screen, open the client with `?debug=assets` so the bundle is rebuilt from the files on disk instead of a cached copy.

| File | Role |
| --- | --- |
| `static/src/js/operations_board.js` | Client action. Loads items, users, and tags, owns the filters, and calls `searchRead`, `call`, `write`, and `create`. |
| `static/src/js/kpi_strip.js` | The four summary figures. |
| `static/src/js/board_filters.js` | Search, priority, assignee, and stage chips. |
| `static/src/js/work_card.js` | One item, plus the stage button. |
| `static/src/js/work_drawer.js` | Create and edit form. Escape or the backdrop closes it. |
| `static/src/js/board_constants.js` | Stages, priorities, and UTC conversion. |
| `static/src/xml/operations_board.xml` | Templates for those components. |
| `static/src/scss/operations_board.scss` | Layout. Columns scroll sideways on a wide screen and stack below 900px. |

`OperationsBoard` uses `useState` for the items, filters, loading flag, and error text, and `onWillStart` for the first read. A failed RPC leaves the message on the board with **Try again**. A failed save stays in the drawer so the reason can be corrected. The first load shows “Loading the board…”. A later filter change keeps the columns up and shows “Updating…”.

## Local setup

Docker Compose runs Odoo 19 and Postgres 16. The addon is mounted from this repository. The web client listens on port **8076**.

```bash
cd /agent/repos/owl-operations-board
docker compose up -d
```

Create a database, then install **Operations Board**. The install adds Receiving, Picking, Maintenance, and Customer tags, plus six work items on the current company: one overdue, one blocked, and one already done. Log in and open **Operations / Board**.

![Operations board after starting the north-dock pallet](owl_operations_board/static/description/board.png)

Run the Python tests in a throwaway database:

```bash
docker compose run --rm odoo odoo -d ops_board \
  -i owl_operations_board \
  --stop-after-init --no-http \
  --test-tags /owl_operations_board \
  --limit-time-real=1800 --limit-time-cpu=1800
```

The tests cover the blocker rule, the overdue flag, KPI counts, a portal assignee, an operator who can move a stage but cannot delete, a user with no operations group, and the company record rule. They do not boot a browser. After the bundle compiles, check the board itself: filter to Blocked, open the scanner card, clear the reason, and confirm the server keeps the item blocked until a reason is entered. Then mark the carrier card complete and watch the overdue count drop.
