from odoo import fields, models


class OpsWorkTag(models.Model):
    _name = 'ops.work.tag'
    _description = 'Work item tag'
    _order = 'name, id'

    name = fields.Char(required=True)
    color = fields.Integer(string='Color index')

    _name_unique = models.Constraint('unique (name)', 'A tag with this name already exists.')
