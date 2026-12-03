import { Component, onWillStart, useState } from "@odoo/owl";
import { useService } from "@web/core/utils/hooks";
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { standardActionServiceProps } from "@web/webclient/actions/action_service";

import { BoardFilters } from "./board_filters";
import { ITEM_FIELDS, NEXT_STAGE, PRIORITIES, STAGES, rpcMessage } from "./board_constants";
import { KpiStrip } from "./kpi_strip";
import { WorkCard } from "./work_card";
import { WorkDrawer } from "./work_drawer";

export class OperationsBoard extends Component {
    static template = "owl_operations_board.Board";
    static components = { KpiStrip, BoardFilters, WorkCard, WorkDrawer };
    static props = { ...standardActionServiceProps };

    setup() {
        this.orm = useService("orm");
        this.user = user;
        this.stages = STAGES;
        this.priorities = PRIORITIES;
        this.state = useState({
            loading: true,
            refreshing: false,
            error: "",
            drawerError: "",
            saving: false,
            savingId: 0,
            items: [],
            users: [],
            tags: [],
            kpis: { total_active: 0, overdue: 0, blocked: 0, completion_rate: 0 },
            filters: { stage: "all", assignee: "all", priority: "all", query: "" },
            drawer: null,
        });
        onWillStart(async () => {
            await this.loadMeta();
            await this.reload();
        });
    }

    get tagsById() {
        const map = {};
        for (const tag of this.state.tags) {
            map[tag.id] = tag;
        }
        return map;
    }

    get columns() {
        const stages = this.state.filters.stage === "all"
            ? STAGES
            : STAGES.filter((stage) => stage.id === this.state.filters.stage);
        return stages.map((stage) => ({
            ...stage,
            items: this.state.items.filter((item) => item.stage === stage.id),
        }));
    }

    get activeItem() {
        if (!this.state.drawer || this.state.drawer.mode !== "edit") {
            return null;
        }
        return this.state.items.find((item) => item.id === this.state.drawer.id) || null;
    }

    kpiDomain() {
        return this._domain(false);
    }

    listDomain() {
        return this._domain(true);
    }

    _domain(includeStage) {
        const domain = [];
        const filters = this.state.filters;
        if (includeStage && filters.stage !== "all") {
            domain.push(["stage", "=", filters.stage]);
        }
        if (filters.priority !== "all") {
            domain.push(["priority", "=", filters.priority]);
        }
        if (filters.assignee === "mine") {
            domain.push(["user_id", "=", this.user.userId]);
        } else if (filters.assignee === "unassigned") {
            domain.push(["user_id", "=", false]);
        } else if (filters.assignee !== "all") {
            domain.push(["user_id", "=", Number(filters.assignee)]);
        }
        const query = filters.query.trim();
        if (query) {
            domain.push(
                "|", "|",
                ["name", "ilike", query],
                ["reference", "ilike", query],
                ["blocker_reason", "ilike", query],
            );
        }
        return domain;
    }

    async loadMeta() {
        try {
            const [users, tags] = await Promise.all([
                this.orm.searchRead("res.users", [["share", "=", false]], ["id", "name"], { order: "name", limit: 100 }),
                this.orm.searchRead("ops.work.tag", [], ["id", "name", "color"], { order: "name" }),
            ]);
            this.state.users = users;
            this.state.tags = tags;
        } catch (error) {
            this.state.error = rpcMessage(error);
        }
    }

    async reload(options = {}) {
        if (!options.silent) {
            this.state.loading = true;
        }
        this.state.refreshing = Boolean(options.silent);
        if (!options.keepError) {
            this.state.error = "";
        }
        try {
            const [items, kpis] = await Promise.all([
                this.orm.searchRead("ops.work.item", this.listDomain(), ITEM_FIELDS, {
                    order: "priority_rank desc, sla_deadline asc, id desc",
                    limit: 200,
                }),
                this.orm.call("ops.work.item", "board_kpis", [this.kpiDomain()]),
            ]);
            this.state.items = items;
            this.state.kpis = kpis;
        } catch (error) {
            this.state.error = rpcMessage(error);
        } finally {
            this.state.loading = false;
            this.state.refreshing = false;
        }
    }

    onSearch(event) {
        this.state.filters.query = event.target.value;
        clearTimeout(this.searchTimer);
        this.searchTimer = setTimeout(() => this.reload({ silent: true }), 200);
    }

    onPriority(event) {
        this.state.filters.priority = event.target.value;
        this.reload({ silent: true });
    }

    onAssignee(event) {
        this.state.filters.assignee = event.target.value;
        this.reload({ silent: true });
    }

    onStage(stage) {
        this.state.filters.stage = stage;
        this.reload({ silent: true });
    }

    onRefresh() {
        this.reload();
    }

    openItem(item) {
        this.state.drawerError = "";
        this.state.drawer = { mode: "edit", id: item.id, key: `edit-${item.id}`, presetStage: "" };
    }

    openBlock(item) {
        this.state.drawerError = "";
        this.state.drawer = { mode: "edit", id: item.id, key: `block-${item.id}`, presetStage: "blocked" };
    }

    onNew() {
        this.state.drawerError = "";
        this.state.drawer = { mode: "create", id: 0, key: `new-${Date.now()}`, presetStage: "" };
    }

    closeDrawer() {
        this.state.drawer = null;
        this.state.drawerError = "";
    }

    async advanceItem(item) {
        const next = NEXT_STAGE[item.stage];
        if (!next) {
            return;
        }
        this.state.savingId = item.id;
        this.state.error = "";
        try {
            await this.orm.call("ops.work.item", "set_stage", [[item.id], next.id]);
            await this.reload({ silent: true, keepError: true });
        } catch (error) {
            this.state.error = rpcMessage(error);
        } finally {
            this.state.savingId = 0;
        }
    }

    async onSubmit(vals) {
        if (!vals.name) {
            this.state.drawerError = "Give the item a name.";
            return;
        }
        this.state.saving = true;
        this.state.drawerError = "";
        const drawer = this.state.drawer;
        try {
            if (drawer.mode === "create") {
                await this.orm.create("ops.work.item", [vals]);
                this.state.drawer = null;
            } else {
                await this.orm.write("ops.work.item", [drawer.id], vals);
            }
            await this.reload({ silent: true, keepError: true });
            if (this.state.drawer && this.state.drawer.mode === "edit" && !this.activeItem) {
                this.state.drawer = null;
            } else if (this.state.drawer && this.state.drawer.mode === "edit") {
                this.state.drawer.key = `edit-${this.state.drawer.id}-${Date.now()}`;
                this.state.drawer.presetStage = "";
            }
        } catch (error) {
            this.state.drawerError = rpcMessage(error);
        } finally {
            this.state.saving = false;
        }
    }
}

registry.category("actions").add("owl_operations_board", OperationsBoard);
