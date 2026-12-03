import { Component } from "@odoo/owl";

export class KpiStrip extends Component {
    static template = "owl_operations_board.KpiStrip";
    static props = {
        kpis: Object,
    };
}
