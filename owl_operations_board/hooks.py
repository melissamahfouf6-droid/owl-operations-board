from datetime import timedelta

from odoo import fields


def ops_board_post_init(env):
    """Seed a small floor so a fresh database opens on a live board."""
    Item = env['ops.work.item'].sudo()
    if Item.search_count([]):
        return
    now = fields.Datetime.to_datetime(fields.Datetime.now())
    past = (now - timedelta(days=1)).strftime('%Y-%m-%d %H:%M:%S')
    soon = (now + timedelta(hours=6)).strftime('%Y-%m-%d %H:%M:%S')
    later = (now + timedelta(days=2)).strftime('%Y-%m-%d %H:%M:%S')
    admin = env.ref('base.user_admin')
    receiving = env.ref('owl_operations_board.tag_receiving')
    picking = env.ref('owl_operations_board.tag_picking')
    maintenance = env.ref('owl_operations_board.tag_maintenance')
    customer = env.ref('owl_operations_board.tag_customer')
    Item.create([
        {
            'name': 'Receive the north dock pallet',
            'priority': 'high',
            'stage': 'ready',
            'user_id': admin.id,
            'sla_deadline': soon,
            'tag_ids': [fields.Command.set([receiving.id])],
        },
        {
            'name': 'Cycle count aisle C',
            'priority': 'normal',
            'stage': 'in_progress',
            'user_id': admin.id,
            'sla_deadline': later,
            'tag_ids': [fields.Command.set([picking.id])],
        },
        {
            'name': 'Replace the jammed scanner at pack station 2',
            'priority': 'urgent',
            'stage': 'blocked',
            'user_id': admin.id,
            'sla_deadline': past,
            'blocker_reason': 'The vendor has not shipped the replacement scan head.',
            'tag_ids': [fields.Command.set([maintenance.id])],
        },
        {
            'name': 'Confirm the evening transfer to the cold room',
            'priority': 'low',
            'stage': 'backlog',
            'sla_deadline': later,
            'tag_ids': [fields.Command.set([picking.id])],
        },
        {
            'name': 'Close the Friday returns batch',
            'priority': 'normal',
            'stage': 'done',
            'user_id': admin.id,
            'sla_deadline': past,
            'tag_ids': [fields.Command.set([receiving.id])],
        },
        {
            'name': 'Call the carrier about the missed pickup',
            'priority': 'urgent',
            'stage': 'ready',
            'sla_deadline': past,
            'tag_ids': [fields.Command.set([customer.id])],
        },
    ])
