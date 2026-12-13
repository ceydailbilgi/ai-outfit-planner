-- Güvenlik sıkılaştırması:
--  1) Kıyafet fotoğraf yolu yalnızca kullanıcının kendi klasörünü gösterebilir.
--  2) Kullanıcının yazdığı metinler için veritabanında uzunluk sınırı.
-- SQL Editor'da bir kez çalıştır (tekrar çalıştırmak güvenlidir).

-- Önce kontrol: başka bir klasörü gösteren kayıt var mı? (normalde 0 olmalı)
-- select count(*) from public.closet_items
--   where image_path is not null and image_path not like user_id::text || '/%';

-- Kurala uymayan (başkasının klasörünü gösteren) yolları temizle
update public.closet_items
  set image_path = null
  where image_path is not null and image_path not like user_id::text || '/%';

-- Uzun metinleri kırp
update public.closet_items set sub_category = left(sub_category, 60) where char_length(sub_category) > 60;
update public.closet_items set color = left(color, 40) where char_length(color) > 40;

alter table public.closet_items drop constraint if exists closet_items_image_path_owner;
alter table public.closet_items add constraint closet_items_image_path_owner
  check (image_path is null or (image_path like user_id::text || '/%' and char_length(image_path) <= 200));

alter table public.closet_items drop constraint if exists closet_items_text_lengths;
alter table public.closet_items add constraint closet_items_text_lengths
  check (
    (sub_category is null or char_length(sub_category) <= 60)
    and (color is null or char_length(color) <= 40)
    and char_length(category) <= 20
    and (seasons is null or char_length(seasons::text) <= 100)
  );

-- Eski kayıtlarda büyük harfle yazılmış kategorileri ('Top') düzelt, sonra yalnızca geçerli değerlere izin ver
update public.closet_items set category = lower(category) where category <> lower(category);
alter table public.closet_items drop constraint if exists closet_items_category_valid;
alter table public.closet_items add constraint closet_items_category_valid
  check (category in ('top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory'));

notify pgrst, 'reload schema';
