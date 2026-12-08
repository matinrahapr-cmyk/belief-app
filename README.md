# مهندسی سیستم باورها (MVP)

اپ دورهٔ «مهندسی سیستم باورها»: ده روز رایگان، بعد اشتراک با زرین‌پال. نوشته‌های کاربر فقط روی گوشی خودش و رمزنگاری‌شده می‌ماند.

| پوشه | چیست |
|---|---|
| `server/` | Flask + SQLite: API، ورود با پیامک، اشتراک، پخش صوت، **پنل مدیریت** در `/admin` |
| `web/` | اپ کاربر (PWA، React + Vite): اتاق فرمان، کوهستان تحول، دادگاه باورها، صدای درون |
| `docs/DEPLOY.md` | راهنمای نصب روی هاست cPanel |

## اجرای محلی برای تست

```bash
# ۱. ساخت اپ کاربر
cd web && npm ci && npm run build && cd ..

# ۲. سرور
cd server
python -m venv .venv && source .venv/bin/activate   # در ویندوز: .venv\Scripts\activate
pip install -r requirements.txt
python scripts/seed_demo.py     # دورهٔ نمونه + ادمین demo / demo-password
python scripts/dev.py           # http://127.0.0.1:5000
```

- اپ: `http://127.0.0.1:5000` · کد ورود در همان ترمینال سرور چاپ می‌شود.
- پنل: `http://127.0.0.1:5000/admin/` با `demo` / `demo-password`.
- برای تغییر سریع ظاهر اپ، `npm run dev` در `web/` (درخواست‌های `/api` به سرور ۵۰۰۰ می‌رود).
- برای امتحان پایان دورهٔ رایگان، از پنل روی کاربر «مسدود» یا در دیتابیس `trial_ends_at` را عقب بکش.

## تست‌ها

```bash
cd server && python -m unittest discover -s tests -t .
```
GitHub Actions با هر push تست‌های سرور را اجرا و اپ را build می‌کند.

## ایرادها
هر ایراد را به‌صورت Issue ثبت کن: کدام صفحه، چه کردی، چه انتظار داشتی، چه دیدی (اسکرین‌شات کمک می‌کند).
