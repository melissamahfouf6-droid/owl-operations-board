import { Component } from "@odoo/owl";

import { NEXT_STAGE, formatDeadline, priorityLabel } from "./board_constants";

export class WorkCard extends Component {
    static template = "owl_operations_board.Card";
    static props = {
        item: Object,
        tagsById: Object,
        saving: Boolean,
        onOpen: Function,
        onAdvance: Function,
        onBlock: Function,
    };

    formatDeadline = formatDeadline;
    priorityLabel = priorityLabel;

    get nextStage() {
        return NEXT_STAGE[this.props.item.stage];
    }

    get assignee() {
        const user = this.props.item.user_id;
        return user ? user[1] : "Unassigned";
    }

    get tags() {
        return (this.props.item.tag_ids || [])
            .map((id) => this.props.tagsById[id])
            .filter(Boolean);
    }
}
