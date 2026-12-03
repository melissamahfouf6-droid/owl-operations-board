from datetime import timedelta

from odoo import Command, fields
from odoo.exceptions import AccessError, UserError, ValidationError
from odoo.tests import TransactionCase, tagged


@tagged('post_install', '-at_install')
class TestOperationsBoard(TransactionCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.Item = cls.env['ops.work.item']
        cls.past = (fields.Datetime.to_datetime(fields.Datetime.now()) - timedelta(days=2)).strftime('%Y-%m-%d %H:%M:%S')
        cls.operator = cls.env['res.users'].with_context(no_reset_password=True).create({
            'name': 'Floor operator',
            'login': 'ops_floor_operator',
            'email': 'ops_floor_operator@example.com',
            'group_ids': [Command.set([cls.env.ref('owl_operations_board.group_ops_user').id])],
            'company_id': cls.env.company.id,
            'company_ids': [Command.set([cls.env.company.id])],
        })
        cls.outsider = cls.env['res.users'].with_context(no_reset_password=True).create({
            'name': 'Board outsider',
            'login': 'ops_board_outsider',
            'email': 'ops_board_outsider@example.com',
            'group_ids': [Command.set([cls.env.ref('base.group_user').id])],
            'company_id': cls.env.company.id,
            'company_ids': [Command.set([cls.env.company.id])],
        })

    def test_blocked_item_requires_a_reason(self):
        with self.assertRaises(ValidationError):
            self.Item.create({'name': 'Stuck pallet', 'stage': 'blocked'})
        item = self.Item.create({'name': 'Stuck pallet', 'stage': 'ready'})
        with self.assertRaises(UserError):
            item.set_stage('blocked')
        item.set_stage('blocked', blocker_reason='  Waiting on the seal kit  ')
        self.assertEqual(item.stage, 'blocked')
        self.assertEqual(item.blocker_reason, 'Waiting on the seal kit')
        item.set_stage('ready')
        self.assertEqual(item.stage, 'ready')
        self.assertFalse(item.blocker_reason)

    def test_overdue_flag_and_kpis(self):
        item = self.Item.create({
            'name': 'KPI overdue carrier call',
            'stage': 'ready',
            'priority': 'urgent',
            'sla_deadline': self.past,
        })
        self.assertTrue(item.is_overdue)
        self.assertTrue(item.reference.startswith('OPS/'))
        kpis = self.Item.board_kpis([('id', '=', item.id)])
        self.assertEqual(kpis['total_active'], 1)
        self.assertEqual(kpis['overdue'], 1)
        self.assertEqual(kpis['blocked'], 0)
        self.assertEqual(kpis['completion_rate'], 0.0)
        item.set_stage('done')
        self.assertFalse(item.is_overdue)
        kpis = self.Item.board_kpis([('id', '=', item.id)])
        self.assertEqual(kpis['total_active'], 0)
        self.assertEqual(kpis['overdue'], 0)
        self.assertEqual(kpis['completion_rate'], 100.0)
        with self.assertRaises(UserError):
            item.set_stage('not-a-stage')

    def test_portal_user_cannot_be_assigned(self):
        portal = self.env['res.users'].with_context(no_reset_password=True).create({
            'name': 'Dock portal',
            'login': 'ops_dock_portal',
            'email': 'ops_dock_portal@example.com',
            'group_ids': [Command.set([self.env.ref('base.group_portal').id])],
        })
        with self.assertRaises(ValidationError):
            self.Item.create({'name': 'Portal assignment', 'user_id': portal.id})

    def test_access_and_company_rule(self):
        item = self.Item.create({'name': 'Visible on this floor', 'stage': 'backlog'})
        with self.assertRaises(AccessError):
            self.Item.with_user(self.outsider).search([])
        item.with_user(self.operator).set_stage('ready')
        self.assertEqual(item.stage, 'ready')
        with self.assertRaises(AccessError):
            item.with_user(self.operator).unlink()

        other = self.env['res.company'].create({
            'name': 'South dock',
            'currency_id': self.env.company.currency_id.id,
        })
        hidden = self.Item.create({'name': 'South dock only', 'company_id': other.id})
        found = self.Item.with_user(self.operator).search([('id', '=', hidden.id)])
        self.assertFalse(found)
