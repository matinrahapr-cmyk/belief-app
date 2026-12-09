# استقرار MVP روی هاست cPanel

این برنامه کاملاً جدا از `market-signal-system` است: پوشه، virtualenv، دیتابیس و زیردامنهٔ خودش را دارد.

## ۱. زیردامنه
در cPanel، بخش **Domains**، زیردامنهٔ `app.mamadmatin.ir` را بساز و در **SSL/TLS Status** برایش گواهی Let's Encrypt بگیر.

## ۲. آپلود کد
پوشهٔ برنامه را در `/home/mamadmat/belief-app/` بگذار (بیرون از `public_html`):
```
belief-app/
  passenger_wsgi.py  requirements.txt  .env
  app/  scripts/  tests/
  web/      ← خروجی ساخت اپ کاربر (dist)، بعداً
  var/      ← دیتابیس، صوت‌ها، پشتیبان‌ها (خودکار ساخته می‌شود)
```

## ۳. Setup Python App
- **Create Application**، نسخهٔ Python **3.14**
- Application root: `belief-app`
- Application URL: `app.mamadmatin.ir`
- Application startup file: `passenger_wsgi.py`، Entry point: `application`

بعد در Terminal:
```bash
source ~/virtualenv/belief-app/3.14/bin/activate
cd ~/belief-app
pip install -r requirements.txt
cp .env.example .env && chmod 600 .env    # بعد مقادیر را پر کن
python -c "import secrets;print(secrets.token_hex(32))"   # مقدار SECRET_KEY
chmod 750 var
python -m unittest discover -s tests -t .   # باید OK بدهد
python scripts/create_admin.py matin owner  # رمز پنل را می‌پرسد
```
در Setup Python App دکمهٔ **Restart** را بزن.

## ۴. Cron
```
23 3 * * *  /home/mamadmat/virtualenv/belief-app/3.14/bin/python /home/mamadmat/belief-app/scripts/daily.py >/dev/null 2>&1
```
پشتیبان روزانهٔ دیتابیس (۷ نسخهٔ آخر در `var/backups`) و پاک کردن کدهای ورود قدیمی.

## ۵. بررسی بعد از استقرار
- `https://app.mamadmatin.ir/healthz` ← `{"ok": true}`
- `https://app.mamadmatin.ir/.env` و `/var/app.sqlite` ← نباید باز شوند (۴۰۳ یا ۴۰۴)
- `https://app.mamadmatin.ir/admin/` ← فرم ورود پنل

## ۶. زرین‌پال
اول با `ZARINPAL_SANDBOX=1` یک خرید آزمایشی کن. آدرس بازگشت خودکار `https://app.mamadmatin.ir/api/pay/callback/<id>` است و دامنه باید در پنل زرین‌پال ثبت شده باشد. بعد `ZARINPAL_SANDBOX=0` و Restart.

## ۷. صوت‌ها
پیش از آپلود، روی کامپیوتر خودت فشرده کن (ffmpeg):
```bash
ffmpeg -i input.wav -ac 1 -c:a aac -b:a 64k -af loudnorm=I=-16 p1-s01-l1.m4a
```
بعد از پنل، صفحهٔ هر درس، فایل را آپلود کن. اگر آپلود فایل‌های بزرگ خطا داد، سقف آپلود هاست (LimitRequestBody) را از پشتیبانی بپرس.

## Loading lesson content

Each written day lives in `server/content/<code>.json` (text, summary cards, "more" notes, exercise, evening questions).
Load or update it on the host, then upload the audio for each lesson in the admin panel:

    python scripts/load_content.py content/p1-s01.json --publish

Running it again updates the text and keeps any uploaded audio.
