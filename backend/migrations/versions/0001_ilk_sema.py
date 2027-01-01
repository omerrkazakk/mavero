"""ilk sema"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('businesses',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=120), nullable=False),
    sa.Column('is_sample', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_table('users',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('email', sa.String(length=254), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('password_hash', sa.String(length=255), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('email')
    )
    op.create_table('login_sessions',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('user_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('token_hash', sa.String(length=64), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('revoked', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('token_hash')
    )
    op.create_index(op.f('ix_login_sessions_user_id'), 'login_sessions', ['user_id'], unique=False)
    op.create_table('media',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('mime', sa.String(length=40), nullable=False),
    sa.Column('data', sa.LargeBinary(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_media_business_id'), 'media', ['business_id'], unique=False)
    op.create_table('restaurants',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=120), nullable=False),
    sa.Column('slug', sa.String(length=60), nullable=False),
    sa.Column('tagline', sa.String(length=160), nullable=False),
    sa.Column('description', sa.Text(), nullable=False),
    sa.Column('phone', sa.String(length=40), nullable=False),
    sa.Column('email', sa.String(length=254), nullable=False),
    sa.Column('logo_url', sa.String(length=300), nullable=False),
    sa.Column('cover_url', sa.String(length=300), nullable=False),
    sa.Column('timezone', sa.String(length=60), nullable=False),
    sa.Column('currency', sa.String(length=3), nullable=False),
    sa.Column('language', sa.String(length=5), nullable=False),
    sa.Column('brand', sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'), nullable=False),
    sa.Column('hours', sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'), nullable=False),
    sa.Column('rules', sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'), nullable=False),
    sa.Column('listed', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('slug')
    )
    op.create_index(op.f('ix_restaurants_business_id'), 'restaurants', ['business_id'], unique=False)
    op.create_table('branches',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('restaurant_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=120), nullable=False),
    sa.Column('address', sa.String(length=300), nullable=False),
    sa.Column('phone', sa.String(length=40), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_branches_business_id'), 'branches', ['business_id'], unique=False)
    op.create_index(op.f('ix_branches_restaurant_id'), 'branches', ['restaurant_id'], unique=False)
    op.create_table('customers',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('restaurant_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('phone', sa.String(length=40), nullable=False),
    sa.Column('phone_key', sa.String(length=40), nullable=False),
    sa.Column('email', sa.String(length=254), nullable=False),
    sa.Column('note', sa.Text(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('restaurant_id', 'phone_key')
    )
    op.create_index(op.f('ix_customers_business_id'), 'customers', ['business_id'], unique=False)
    op.create_index(op.f('ix_customers_restaurant_id'), 'customers', ['restaurant_id'], unique=False)
    op.create_table('menu_categories',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('restaurant_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=80), nullable=False),
    sa.Column('sort', sa.Integer(), nullable=False),
    sa.Column('archived', sa.Boolean(), nullable=False),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_menu_categories_business_id'), 'menu_categories', ['business_id'], unique=False)
    op.create_index(op.f('ix_menu_categories_restaurant_id'), 'menu_categories', ['restaurant_id'], unique=False)
    op.create_table('floors',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=80), nullable=False),
    sa.Column('level', sa.Integer(), nullable=False),
    sa.Column('archived', sa.Boolean(), nullable=False),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_floors_branch_id'), 'floors', ['branch_id'], unique=False)
    op.create_index(op.f('ix_floors_business_id'), 'floors', ['business_id'], unique=False)
    op.create_table('layouts',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('status', sa.String(length=10), nullable=False),
    sa.Column('version', sa.Integer(), nullable=False),
    sa.Column('halls', sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('published_at', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_layouts_branch_id'), 'layouts', ['branch_id'], unique=False)
    op.create_index(op.f('ix_layouts_business_id'), 'layouts', ['business_id'], unique=False)
    op.create_index('uq_layout_live', 'layouts', ['branch_id', 'status'], unique=True, postgresql_where=sa.text("status <> 'archived'"), sqlite_where=sa.text("status <> 'archived'"))
    op.create_table('memberships',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('user_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=True),
    sa.Column('role', sa.String(length=20), nullable=False),
    sa.Column('active', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('user_id', 'business_id')
    )
    op.create_index(op.f('ix_memberships_branch_id'), 'memberships', ['branch_id'], unique=False)
    op.create_index(op.f('ix_memberships_business_id'), 'memberships', ['business_id'], unique=False)
    op.create_index(op.f('ix_memberships_user_id'), 'memberships', ['user_id'], unique=False)
    op.create_table('menu_items',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('restaurant_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('category_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=120), nullable=False),
    sa.Column('description', sa.String(length=600), nullable=False),
    sa.Column('allergens', sa.String(length=200), nullable=False),
    sa.Column('price', sa.Numeric(precision=12, scale=2), nullable=False),
    sa.Column('image_url', sa.String(length=300), nullable=False),
    sa.Column('model_url', sa.String(length=300), nullable=False),
    sa.Column('available', sa.Boolean(), nullable=False),
    sa.Column('archived', sa.Boolean(), nullable=False),
    sa.Column('sort', sa.Integer(), nullable=False),
    sa.CheckConstraint('price >= 0', name='ck_item_price'),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['category_id'], ['menu_categories.id'], ),
    sa.ForeignKeyConstraint(['restaurant_id'], ['restaurants.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_menu_items_business_id'), 'menu_items', ['business_id'], unique=False)
    op.create_index(op.f('ix_menu_items_category_id'), 'menu_items', ['category_id'], unique=False)
    op.create_index(op.f('ix_menu_items_restaurant_id'), 'menu_items', ['restaurant_id'], unique=False)
    op.create_table('wait_entries',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('phone', sa.String(length=40), nullable=False),
    sa.Column('guests', sa.Integer(), nullable=False),
    sa.Column('note', sa.String(length=300), nullable=False),
    sa.Column('status', sa.String(length=10), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_wait_entries_branch_id'), 'wait_entries', ['branch_id'], unique=False)
    op.create_index(op.f('ix_wait_entries_business_id'), 'wait_entries', ['business_id'], unique=False)
    op.create_table('halls',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('floor_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=80), nullable=False),
    sa.Column('kind', sa.String(length=20), nullable=False),
    sa.Column('surface', sa.String(length=20), nullable=False),
    sa.Column('width', sa.Float(), nullable=False),
    sa.Column('depth', sa.Float(), nullable=False),
    sa.Column('sort', sa.Integer(), nullable=False),
    sa.Column('archived', sa.Boolean(), nullable=False),
    sa.CheckConstraint('width > 0 AND depth > 0', name='ck_hall_size'),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['floor_id'], ['floors.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_halls_branch_id'), 'halls', ['branch_id'], unique=False)
    op.create_index(op.f('ix_halls_business_id'), 'halls', ['business_id'], unique=False)
    op.create_index(op.f('ix_halls_floor_id'), 'halls', ['floor_id'], unique=False)
    op.create_table('zones',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('hall_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('name', sa.String(length=80), nullable=False),
    sa.Column('archived', sa.Boolean(), nullable=False),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['hall_id'], ['halls.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_zones_branch_id'), 'zones', ['branch_id'], unique=False)
    op.create_index(op.f('ix_zones_business_id'), 'zones', ['business_id'], unique=False)
    op.create_index(op.f('ix_zones_hall_id'), 'zones', ['hall_id'], unique=False)
    op.create_table('dining_tables',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('hall_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('zone_id', sa.Uuid(as_uuid=False), nullable=True),
    sa.Column('merged_into_id', sa.Uuid(as_uuid=False), nullable=True),
    sa.Column('number', sa.String(length=12), nullable=False),
    sa.Column('capacity', sa.Integer(), nullable=False),
    sa.Column('shape', sa.String(length=10), nullable=False),
    sa.Column('accessible', sa.Boolean(), nullable=False),
    sa.Column('active', sa.Boolean(), nullable=False),
    sa.Column('status', sa.String(length=10), nullable=False),
    sa.Column('qr_code', sa.String(length=32), nullable=False),
    sa.CheckConstraint('capacity > 0', name='ck_table_capacity'),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['hall_id'], ['halls.id'], ),
    sa.ForeignKeyConstraint(['merged_into_id'], ['dining_tables.id'], ),
    sa.ForeignKeyConstraint(['zone_id'], ['zones.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('qr_code')
    )
    op.create_index(op.f('ix_dining_tables_branch_id'), 'dining_tables', ['branch_id'], unique=False)
    op.create_index(op.f('ix_dining_tables_business_id'), 'dining_tables', ['business_id'], unique=False)
    op.create_index(op.f('ix_dining_tables_hall_id'), 'dining_tables', ['hall_id'], unique=False)
    op.create_index(op.f('ix_dining_tables_merged_into_id'), 'dining_tables', ['merged_into_id'], unique=False)
    op.create_index(op.f('ix_dining_tables_zone_id'), 'dining_tables', ['zone_id'], unique=False)
    op.create_table('layout_objects',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('layout_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('hall_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('table_id', sa.Uuid(as_uuid=False), nullable=True),
    sa.Column('position', sa.Integer(), nullable=False),
    sa.Column('kind', sa.String(length=30), nullable=False),
    sa.Column('x', sa.Float(), nullable=False),
    sa.Column('y', sa.Float(), nullable=False),
    sa.Column('z', sa.Float(), nullable=False),
    sa.Column('rotation', sa.Float(), nullable=False),
    sa.Column('width', sa.Float(), nullable=False),
    sa.Column('depth', sa.Float(), nullable=False),
    sa.Column('height', sa.Float(), nullable=False),
    sa.Column('props', sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), 'postgresql'), nullable=False),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['hall_id'], ['halls.id'], ),
    sa.ForeignKeyConstraint(['layout_id'], ['layouts.id'], ),
    sa.ForeignKeyConstraint(['table_id'], ['dining_tables.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_layout_objects_business_id'), 'layout_objects', ['business_id'], unique=False)
    op.create_index(op.f('ix_layout_objects_hall_id'), 'layout_objects', ['hall_id'], unique=False)
    op.create_index(op.f('ix_layout_objects_layout_id'), 'layout_objects', ['layout_id'], unique=False)
    op.create_index(op.f('ix_layout_objects_table_id'), 'layout_objects', ['table_id'], unique=False)
    op.create_table('reservations',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('table_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('customer_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('guest_name', sa.String(length=100), nullable=False),
    sa.Column('guests', sa.Integer(), nullable=False),
    sa.Column('starts_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('ends_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('busy_until', sa.DateTime(timezone=True), nullable=False),
    sa.Column('status', sa.String(length=12), nullable=False),
    sa.Column('source', sa.String(length=10), nullable=False),
    sa.Column('note', sa.String(length=500), nullable=False),
    sa.Column('manage_hash', sa.String(length=64), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.CheckConstraint('ends_at > starts_at AND busy_until >= ends_at', name='ck_reservation_range'),
    sa.CheckConstraint('guests > 0', name='ck_reservation_guests'),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['customer_id'], ['customers.id'], ),
    sa.ForeignKeyConstraint(['table_id'], ['dining_tables.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('manage_hash')
    )
    op.create_index('ix_reservation_branch_time', 'reservations', ['branch_id', 'starts_at'], unique=False)
    op.create_index(op.f('ix_reservations_branch_id'), 'reservations', ['branch_id'], unique=False)
    op.create_index(op.f('ix_reservations_business_id'), 'reservations', ['business_id'], unique=False)
    op.create_index(op.f('ix_reservations_customer_id'), 'reservations', ['customer_id'], unique=False)
    op.create_index(op.f('ix_reservations_table_id'), 'reservations', ['table_id'], unique=False)
    op.create_table('reservation_events',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('reservation_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('user_id', sa.Uuid(as_uuid=False), nullable=True),
    sa.Column('event', sa.String(length=20), nullable=False),
    sa.Column('at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['reservation_id'], ['reservations.id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_reservation_events_business_id'), 'reservation_events', ['business_id'], unique=False)
    op.create_index(op.f('ix_reservation_events_reservation_id'), 'reservation_events', ['reservation_id'], unique=False)
    op.create_index(op.f('ix_reservation_events_user_id'), 'reservation_events', ['user_id'], unique=False)
    op.create_table('table_sessions',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('table_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('reservation_id', sa.Uuid(as_uuid=False), nullable=True),
    sa.Column('guests', sa.Integer(), nullable=False),
    sa.Column('join_code', sa.String(length=6), nullable=False),
    sa.Column('opened_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('closed_at', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['reservation_id'], ['reservations.id'], ),
    sa.ForeignKeyConstraint(['table_id'], ['dining_tables.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_table_sessions_branch_id'), 'table_sessions', ['branch_id'], unique=False)
    op.create_index(op.f('ix_table_sessions_business_id'), 'table_sessions', ['business_id'], unique=False)
    op.create_index(op.f('ix_table_sessions_reservation_id'), 'table_sessions', ['reservation_id'], unique=False)
    op.create_index(op.f('ix_table_sessions_table_id'), 'table_sessions', ['table_id'], unique=False)
    op.create_index('uq_open_session', 'table_sessions', ['table_id'], unique=True, postgresql_where=sa.text('closed_at IS NULL'), sqlite_where=sa.text('closed_at IS NULL'))
    op.create_table('guest_tokens',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('session_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('token_hash', sa.String(length=64), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['session_id'], ['table_sessions.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('token_hash')
    )
    op.create_index(op.f('ix_guest_tokens_session_id'), 'guest_tokens', ['session_id'], unique=False)
    op.create_table('orders',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('session_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('number', sa.Integer(), nullable=False),
    sa.Column('status', sa.String(length=10), nullable=False),
    sa.Column('source', sa.String(length=10), nullable=False),
    sa.Column('note', sa.String(length=300), nullable=False),
    sa.Column('client_key', sa.String(length=64), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['session_id'], ['table_sessions.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('session_id', 'client_key')
    )
    op.create_index('ix_order_branch_time', 'orders', ['branch_id', 'created_at'], unique=False)
    op.create_index(op.f('ix_orders_branch_id'), 'orders', ['branch_id'], unique=False)
    op.create_index(op.f('ix_orders_business_id'), 'orders', ['business_id'], unique=False)
    op.create_index(op.f('ix_orders_session_id'), 'orders', ['session_id'], unique=False)
    op.create_table('payments',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('session_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('user_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('method', sa.String(length=10), nullable=False),
    sa.Column('amount', sa.Numeric(precision=12, scale=2), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.CheckConstraint('amount > 0', name='ck_payment_amount'),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['session_id'], ['table_sessions.id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_payments_branch_id'), 'payments', ['branch_id'], unique=False)
    op.create_index(op.f('ix_payments_business_id'), 'payments', ['business_id'], unique=False)
    op.create_index(op.f('ix_payments_session_id'), 'payments', ['session_id'], unique=False)
    op.create_index(op.f('ix_payments_user_id'), 'payments', ['user_id'], unique=False)
    op.create_table('service_requests',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('branch_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('session_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('kind', sa.String(length=12), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('done_at', sa.DateTime(timezone=True), nullable=True),
    sa.ForeignKeyConstraint(['branch_id'], ['branches.id'], ),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['session_id'], ['table_sessions.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_service_requests_branch_id'), 'service_requests', ['branch_id'], unique=False)
    op.create_index(op.f('ix_service_requests_business_id'), 'service_requests', ['business_id'], unique=False)
    op.create_index(op.f('ix_service_requests_session_id'), 'service_requests', ['session_id'], unique=False)
    op.create_table('order_lines',
    sa.Column('id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('business_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('order_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('item_id', sa.Uuid(as_uuid=False), nullable=False),
    sa.Column('position', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(length=120), nullable=False),
    sa.Column('unit_price', sa.Numeric(precision=12, scale=2), nullable=False),
    sa.Column('quantity', sa.Integer(), nullable=False),
    sa.CheckConstraint('quantity > 0', name='ck_line_quantity'),
    sa.ForeignKeyConstraint(['business_id'], ['businesses.id'], ),
    sa.ForeignKeyConstraint(['item_id'], ['menu_items.id'], ),
    sa.ForeignKeyConstraint(['order_id'], ['orders.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_order_lines_business_id'), 'order_lines', ['business_id'], unique=False)
    op.create_index(op.f('ix_order_lines_item_id'), 'order_lines', ['item_id'], unique=False)
    op.create_index(op.f('ix_order_lines_order_id'), 'order_lines', ['order_id'], unique=False)
    # Aynı masada üst üste binen aktif rezervasyonu veritabanı reddeder (hazırlık süresi dahil).
    if op.get_bind().dialect.name == 'postgresql':
        op.execute('CREATE EXTENSION IF NOT EXISTS btree_gist')
        op.execute("""
            ALTER TABLE reservations ADD CONSTRAINT ex_reservation_overlap
            EXCLUDE USING gist (table_id WITH =, tstzrange(starts_at, busy_until) WITH &&)
            WHERE (status IN ('confirmed', 'seated'))
        """)


def downgrade():
    op.drop_index(op.f('ix_order_lines_order_id'), table_name='order_lines')
    op.drop_index(op.f('ix_order_lines_item_id'), table_name='order_lines')
    op.drop_index(op.f('ix_order_lines_business_id'), table_name='order_lines')
    op.drop_table('order_lines')
    op.drop_index(op.f('ix_service_requests_session_id'), table_name='service_requests')
    op.drop_index(op.f('ix_service_requests_business_id'), table_name='service_requests')
    op.drop_index(op.f('ix_service_requests_branch_id'), table_name='service_requests')
    op.drop_table('service_requests')
    op.drop_index(op.f('ix_payments_user_id'), table_name='payments')
    op.drop_index(op.f('ix_payments_session_id'), table_name='payments')
    op.drop_index(op.f('ix_payments_business_id'), table_name='payments')
    op.drop_index(op.f('ix_payments_branch_id'), table_name='payments')
    op.drop_table('payments')
    op.drop_index(op.f('ix_orders_session_id'), table_name='orders')
    op.drop_index(op.f('ix_orders_business_id'), table_name='orders')
    op.drop_index(op.f('ix_orders_branch_id'), table_name='orders')
    op.drop_index('ix_order_branch_time', table_name='orders')
    op.drop_table('orders')
    op.drop_index(op.f('ix_guest_tokens_session_id'), table_name='guest_tokens')
    op.drop_table('guest_tokens')
    op.drop_index('uq_open_session', table_name='table_sessions', postgresql_where=sa.text('closed_at IS NULL'), sqlite_where=sa.text('closed_at IS NULL'))
    op.drop_index(op.f('ix_table_sessions_table_id'), table_name='table_sessions')
    op.drop_index(op.f('ix_table_sessions_reservation_id'), table_name='table_sessions')
    op.drop_index(op.f('ix_table_sessions_business_id'), table_name='table_sessions')
    op.drop_index(op.f('ix_table_sessions_branch_id'), table_name='table_sessions')
    op.drop_table('table_sessions')
    op.drop_index(op.f('ix_reservation_events_user_id'), table_name='reservation_events')
    op.drop_index(op.f('ix_reservation_events_reservation_id'), table_name='reservation_events')
    op.drop_index(op.f('ix_reservation_events_business_id'), table_name='reservation_events')
    op.drop_table('reservation_events')
    op.drop_index(op.f('ix_reservations_table_id'), table_name='reservations')
    op.drop_index(op.f('ix_reservations_customer_id'), table_name='reservations')
    op.drop_index(op.f('ix_reservations_business_id'), table_name='reservations')
    op.drop_index(op.f('ix_reservations_branch_id'), table_name='reservations')
    op.drop_index('ix_reservation_branch_time', table_name='reservations')
    op.drop_table('reservations')
    op.drop_index(op.f('ix_layout_objects_table_id'), table_name='layout_objects')
    op.drop_index(op.f('ix_layout_objects_layout_id'), table_name='layout_objects')
    op.drop_index(op.f('ix_layout_objects_hall_id'), table_name='layout_objects')
    op.drop_index(op.f('ix_layout_objects_business_id'), table_name='layout_objects')
    op.drop_table('layout_objects')
    op.drop_index(op.f('ix_dining_tables_zone_id'), table_name='dining_tables')
    op.drop_index(op.f('ix_dining_tables_merged_into_id'), table_name='dining_tables')
    op.drop_index(op.f('ix_dining_tables_hall_id'), table_name='dining_tables')
    op.drop_index(op.f('ix_dining_tables_business_id'), table_name='dining_tables')
    op.drop_index(op.f('ix_dining_tables_branch_id'), table_name='dining_tables')
    op.drop_table('dining_tables')
    op.drop_index(op.f('ix_zones_hall_id'), table_name='zones')
    op.drop_index(op.f('ix_zones_business_id'), table_name='zones')
    op.drop_index(op.f('ix_zones_branch_id'), table_name='zones')
    op.drop_table('zones')
    op.drop_index(op.f('ix_halls_floor_id'), table_name='halls')
    op.drop_index(op.f('ix_halls_business_id'), table_name='halls')
    op.drop_index(op.f('ix_halls_branch_id'), table_name='halls')
    op.drop_table('halls')
    op.drop_index(op.f('ix_wait_entries_business_id'), table_name='wait_entries')
    op.drop_index(op.f('ix_wait_entries_branch_id'), table_name='wait_entries')
    op.drop_table('wait_entries')
    op.drop_index(op.f('ix_menu_items_restaurant_id'), table_name='menu_items')
    op.drop_index(op.f('ix_menu_items_category_id'), table_name='menu_items')
    op.drop_index(op.f('ix_menu_items_business_id'), table_name='menu_items')
    op.drop_table('menu_items')
    op.drop_index(op.f('ix_memberships_user_id'), table_name='memberships')
    op.drop_index(op.f('ix_memberships_business_id'), table_name='memberships')
    op.drop_index(op.f('ix_memberships_branch_id'), table_name='memberships')
    op.drop_table('memberships')
    op.drop_index('uq_layout_live', table_name='layouts', postgresql_where=sa.text("status <> 'archived'"), sqlite_where=sa.text("status <> 'archived'"))
    op.drop_index(op.f('ix_layouts_business_id'), table_name='layouts')
    op.drop_index(op.f('ix_layouts_branch_id'), table_name='layouts')
    op.drop_table('layouts')
    op.drop_index(op.f('ix_floors_business_id'), table_name='floors')
    op.drop_index(op.f('ix_floors_branch_id'), table_name='floors')
    op.drop_table('floors')
    op.drop_index(op.f('ix_menu_categories_restaurant_id'), table_name='menu_categories')
    op.drop_index(op.f('ix_menu_categories_business_id'), table_name='menu_categories')
    op.drop_table('menu_categories')
    op.drop_index(op.f('ix_customers_restaurant_id'), table_name='customers')
    op.drop_index(op.f('ix_customers_business_id'), table_name='customers')
    op.drop_table('customers')
    op.drop_index(op.f('ix_branches_restaurant_id'), table_name='branches')
    op.drop_index(op.f('ix_branches_business_id'), table_name='branches')
    op.drop_table('branches')
    op.drop_index(op.f('ix_restaurants_business_id'), table_name='restaurants')
    op.drop_table('restaurants')
    op.drop_index(op.f('ix_media_business_id'), table_name='media')
    op.drop_table('media')
    op.drop_index(op.f('ix_login_sessions_user_id'), table_name='login_sessions')
    op.drop_table('login_sessions')
    op.drop_table('users')
    op.drop_table('businesses')
