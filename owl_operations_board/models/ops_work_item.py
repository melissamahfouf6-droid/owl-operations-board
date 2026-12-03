from odoo import api, fields, models
from odoo.exceptions import UserError, ValidationError

STAGES = [
    ('backlog', 'Backlog'),
    ('ready', 'Ready'),
    ('in_progress', 'In progress'),
    ('blocked', 'Blocked'),
    ('done', 'Done'),
]
PRIORITIES = [
    ('low', 'Low'),
    ('normal', 'Normal'),
    ('high', 'High'),
    ('urgent', 'Urgent'),
]
PRIORITY_RANK = {'low': 0, 'normal': 1, 'high': 2, 'urgent': 3}


class OpsWorkItem(models.Model):
    _name = 'ops.work.item'
    _description = 'Operational work item'
    _inherit = ['mail.thread']
    _order = 'priority_rank desc, sla_deadline asc, id desc'

    name = fields.Char(required=True, tracking=True)
    reference = fields.Char(readonly=True, copy=False, index=True, default='New')
    priority = fields.Selection(PRIORITIES, required=True, default='normal', tracking=True, index=True)
    priority_rank = fields.Integer(compute='_compute_priority_rank', store=True)
    stage = fields.Selection(STAGES, required=True, default='backlog', tracking=True, index=True)
    user_id = fields.Many2one('res.users', string='Assignee', tracking=True, index=True, domain=[('share', '=', False)])
    sla_deadline = fields.Datetime(string='SLA deadline', tracking=True, index=True)
    blocker_reason = fields.Text(tracking=True)
    tag_ids = fields.Many2many('ops.work.tag', string='Tags')
    note = fields.Text()
    company_id = fields.Many2one('res.company', required=True, default=lambda self: self.env.company, index=True)
    is_overdue = fields.Boolean(compute='_compute_is_overdue')

    @api.depends('priority')
    def _compute_priority_rank(self):
        for item in self:
            item.priority_rank = PRIORITY_RANK.get(item.priority, 1)

    @api.depends('stage', 'sla_deadline')
    def _compute_is_overdue(self):
        now = fields.Datetime.to_datetime(fields.Datetime.now())
        for item in self:
            deadline = fields.Datetime.to_datetime(item.sla_deadline) if item.sla_deadline else False
            item.is_overdue = bool(deadline and item.stage != 'done' and deadline < now)

    @api.model_create_multi
    def create(self, vals_list):
        sequence = self.env['ir.sequence']
        for vals in vals_list:
            if not vals.get('reference') or vals.get('reference') == 'New':
                vals['reference'] = sequence.next_by_code('ops.work.item') or 'OPS'
            if vals.get('stage') and vals['stage'] != 'blocked':
                vals['blocker_reason'] = False
        return super().create(vals_list)

    def write(self, vals):
        vals = dict(vals)
        if vals.get('stage') and vals['stage'] != 'blocked':
            vals['blocker_reason'] = False
        return super().write(vals)

    @api.constrains('stage', 'blocker_reason')
    def _check_blocker_reason(self):
        for item in self:
            if item.stage == 'blocked' and not (item.blocker_reason or '').strip():
                raise ValidationError(self.env._(
                    '%s is blocked and needs a reason before it can be saved.',
                    item.name,
                ))

    @api.constrains('user_id')
    def _check_assignee(self):
        for item in self:
            if item.user_id and item.user_id.share:
                raise ValidationError(self.env._('Assign work to an internal user.'))

    def set_stage(self, stage, blocker_reason=None):
        """Move items to a stage. Blocking requires a reason. Other stages clear it."""
        if stage not in dict(STAGES):
            raise UserError(self.env._('Unknown stage %s.', stage))
        for item in self:
            vals = {'stage': stage}
            if stage == 'blocked':
                reason = item.blocker_reason if blocker_reason is None else blocker_reason
                if not (reason or '').strip():
                    raise UserError(self.env._(
                        '%s needs a blocker reason before it can be marked blocked.',
                        item.name,
                    ))
                vals['blocker_reason'] = reason.strip()
            item.write(vals)
        return True

    @api.model
    def board_kpis(self, domain=None):
        """Counts for the board strip. The domain is the active filter, without a stage chip."""
        items = self.search(list(domain or []))
        total = len(items)
        done = items.filtered(lambda item: item.stage == 'done')
        active = items - done
        return {
            'total': total,
            'total_active': len(active),
            'overdue': len(active.filtered('is_overdue')),
            'blocked': len(items.filtered(lambda item: item.stage == 'blocked')),
            'completion_rate': round((len(done) * 100.0 / total), 1) if total else 0.0,
        }
