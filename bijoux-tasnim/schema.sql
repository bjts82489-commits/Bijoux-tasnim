CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT, name_fr TEXT NOT NULL, name_ar TEXT DEFAULT '', desc_fr TEXT DEFAULT '', desc_ar TEXT DEFAULT '', price REAL NOT NULL DEFAULT 0, old_price REAL, stock INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, category TEXT DEFAULT '', images TEXT NOT NULL DEFAULT '[]', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT, ref TEXT UNIQUE NOT NULL, name TEXT, phone TEXT, city TEXT, address TEXT, note TEXT DEFAULT '', items TEXT, subtotal REAL, delivery REAL, total REAL, status TEXT DEFAULT 'new', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS throttle(k TEXT, ts INTEGER);

-- PLACEHOLDER SETTINGS: all editable later from /admin
INSERT OR IGNORE INTO settings(k,v) VALUES
('store_name','Bijoux Tasnim'),('whatsapp',''),('phone',''),('email',''),('instagram',''),('tiktok',''),('facebook',''),
('delivery_fee','0'),('free_delivery_min','0'),('logo_url',''),('banner_url',''),
('hero_title_fr','Des bijoux qui vous ressemblent'),('hero_title_ar','مجوهرات تشبهك'),
('hero_sub_fr','[PLACEHOLDER] Sous-titre à personnaliser depuis l''administration.'),('hero_sub_ar','[نص مؤقت] عدّلي هذا النص من لوحة الإدارة.'),
('page_about_fr','[PLACEHOLDER] Texte "À propos" à compléter.'),('page_about_ar','[نص مؤقت] من نحن.'),
('page_delivery_fr','[PLACEHOLDER] Conditions et délais de livraison à compléter.'),('page_delivery_ar','[نص مؤقت] شروط التوصيل.'),
('page_returns_fr','[PLACEHOLDER] Politique de retour et d''échange à compléter.'),('page_returns_ar','[نص مؤقت] سياسة الإرجاع.'),
('page_faq_fr','[PLACEHOLDER] Questions fréquentes à compléter.'),('page_faq_ar','[نص مؤقت] الأسئلة الشائعة.');

-- 6 placeholder products: price 0 = "price to confirm", cannot be ordered until you set a price in /admin
INSERT INTO products(name_fr,price,stock,category) VALUES
('Papillon (à confirmer)',0,0,'bijoux'),
('Collier superposé avec petit nœud (à confirmer)',0,0,'colliers'),
('Collier cygne (à confirmer)',0,0,'colliers'),
('Plaque décorative « I Always Choose You » (à confirmer)',0,0,'bijoux'),
('Set cœur doré (à confirmer)',0,0,'sets'),
('Montre dorée femme, cadran noir (à confirmer)',0,0,'montres');
