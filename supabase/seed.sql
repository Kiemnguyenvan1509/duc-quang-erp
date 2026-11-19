-- Dữ liệu mẫu CHỈ dùng cho môi trường local (supabase db reset).
-- 8 tài khoản demo, mật khẩu chung: Demo@123456

do $$
declare
  u record;
  uid uuid;
begin
  for u in
    select * from (values
      ('admin@ducquang.local',     'Quản trị Hệ thống',  'SUPER_ADMIN',       'QT',    'Quản trị viên'),
      ('giamdoc@ducquang.local',   'Nguyễn Đức Quang',   'DIRECTOR',          'BGD',   'Tổng Giám đốc'),
      ('tpkd@ducquang.local',      'Trần Minh Hải',      'SALES_MANAGER',     'KD',    'Trưởng phòng Kinh doanh'),
      ('sale1@ducquang.local',     'Lê Thu Hà',          'SALES',             'KD',    'Nhân viên Kinh doanh'),
      ('tpkt@ducquang.local',      'Phạm Quốc Dũng',     'TECHNICAL_MANAGER', 'KT',    'Trưởng bộ phận Kỹ thuật'),
      ('kythuat1@ducquang.local',  'Võ Đức Hậu',         'TECHNICIAN',        'KT',    'Kỹ thuật viên'),
      ('ketoan@ducquang.local',    'Đặng Thị Mai',       'ACCOUNTANT',        'KTOAN', 'Kế toán'),
      ('kho@ducquang.local',       'Bùi Văn Nam',        'WAREHOUSE_MANAGER', 'KHO',   'Quản lý kho')
    ) as t(email, full_name, role_code, dept, position)
  loop
    uid := gen_random_uuid();

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
      u.email, extensions.crypt('Demo@123456', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', u.full_name, 'username', split_part(u.email, '@', 1)),
      now(), now(), '', '', '', ''
    );

    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text,
            jsonb_build_object('sub', uid::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());

    update public.profiles
       set department_id = (select id from public.departments where code = u.dept),
           position = u.position
     where id = uid;

    insert into public.user_roles (user_id, role_code) values (uid, u.role_code);
  end loop;
end $$;
