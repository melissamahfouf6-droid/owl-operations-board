{
    'name': 'Operations Board',
    'version': '19.0.1.0.0',
    'category': 'Operations',
    'summary': 'OWL operations board for live work items, SLAs, and blockers',
    'description': """
A client action for the work waiting on the floor. Filter by stage, assignee,
priority, and text, then move an item or record a blocker. The board reads and
writes through the ORM, and the server rejects a blocked item that has no reason.
""",
    'author': 'Melissa Mahfouf',
    'license': 'LGPL-3',
    'depends': ['mail'],
    'data': [
        'security/ops_security.xml',
        'security/ir.model.access.csv',
        'security/ir_rules.xml',
        'data/ops_sequence.xml',
        'data/ops_tags.xml',
        'views/ops_work_item_views.xml',
        'views/menus.xml',
    ],
    'assets': {
        'web.assets_backend': [
            'owl_operations_board/static/src/scss/operations_board.scss',
            'owl_operations_board/static/src/js/**/*.js',
            'owl_operations_board/static/src/xml/**/*.xml',
        ],
    },
    'post_init_hook': 'ops_board_post_init',
    'installable': True,
    'application': True,
}
