import { Component } from "@odoo/owl";

export class BoardFilters extends Component {
    static template = "owl_operations_board.Filters";
    static props = {
        filters: Object,
        users: Array,
        stages: Array,
        priorities: Array,
        onSearch: Function,
        onPriority: Function,
        onAssignee: Function,
        onStage: Function,
    };

    isAssignee(user) {
        return String(this.props.filters.assignee) === String(user.id);
    }
}
