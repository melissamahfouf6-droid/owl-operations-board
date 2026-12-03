import { Component, onMounted, onWillUnmount, useState } from "@odoo/owl";

import { PRIORITIES, STAGES, fromLocalInput, toLocalInput } from "./board_constants";

export class WorkDrawer extends Component {
    static template = "owl_operations_board.Drawer";
    static props = {
        mode: String,
        item: { type: [Object, Boolean], optional: true },
        presetStage: { type: String, optional: true },
        users: Array,
        saving: Boolean,
        error: String,
        onClose: Function,
        onSubmit: Function,
    };

    setup() {
        const item = this.props.item;
        this.stages = STAGES;
        this.priorities = PRIORITIES;
        this.form = useState({
            name: item ? item.name : "",
            priority: item ? item.priority : "normal",
            stage: this.props.presetStage || (item ? item.stage : "backlog"),
            userId: item && item.user_id ? String(item.user_id[0]) : "",
            deadline: item ? toLocalInput(item.sla_deadline) : "",
            blocker: item && item.blocker_reason ? item.blocker_reason : "",
            note: item && item.note ? item.note : "",
        });
        const onKey = (event) => {
            if (event.key === "Escape") {
                this.props.onClose();
            }
        };
        onMounted(() => document.addEventListener("keydown", onKey));
        onWillUnmount(() => document.removeEventListener("keydown", onKey));
    }

    submit(event) {
        event.preventDefault();
        this.props.onSubmit({
            name: this.form.name.trim(),
            priority: this.form.priority,
            stage: this.form.stage,
            user_id: this.form.userId ? Number(this.form.userId) : false,
            sla_deadline: fromLocalInput(this.form.deadline),
            blocker_reason: this.form.stage === "blocked" ? this.form.blocker.trim() : false,
            note: this.form.note || false,
        });
    }
}
